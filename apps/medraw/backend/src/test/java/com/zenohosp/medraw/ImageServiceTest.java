package com.zenohosp.medraw;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.zenohosp.medraw.api.Dtos.ImageDto;
import com.zenohosp.medraw.domain.BoardAccess;
import com.zenohosp.medraw.domain.BoardMember;
import com.zenohosp.medraw.domain.UserRole;
import com.zenohosp.medraw.integration.auth.AuthPrincipal;
import com.zenohosp.medraw.security.ApiException;
import com.zenohosp.medraw.service.BoardService;
import com.zenohosp.medraw.service.ImageInspector;
import com.zenohosp.medraw.service.ImageService;
import com.zenohosp.medraw.service.ModelService;
import com.zenohosp.medraw.tenant.TenantContext;
import jakarta.persistence.EntityManager;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.Random;
import java.util.UUID;
import java.util.zip.CRC32;
import javax.imageio.ImageIO;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.transaction.support.TransactionTemplate;

@IntegrationTest
class ImageServiceTest {

    static final AuthPrincipal A = new AuthPrincipal(Fixtures.A_CONSULTANT, Fixtures.ORG_A, UserRole.consultant, "Dr. Ananya Rao");
    static final AuthPrincipal A2 = new AuthPrincipal(Fixtures.A_RESIDENT, Fixtures.ORG_A, UserRole.resident, "Dr. Vikram Iyer");
    static final AuthPrincipal B = new AuthPrincipal(Fixtures.B_CONSULTANT, Fixtures.ORG_B, UserRole.consultant, "Dr. Suresh Kumar");

    @Autowired
    ImageService images;
    @Autowired
    ModelService assets;
    @Autowired
    BoardService boards;
    @Autowired
    EntityManager em;
    @Autowired
    TransactionTemplate tx;
    @Autowired
    JdbcTemplate jdbc;

    /** A real, clean image with random pixels so every call produces different bytes. */
    static byte[] picture(String format) throws Exception {
        BufferedImage img = new BufferedImage(24, 16, BufferedImage.TYPE_INT_RGB);
        Random r = new Random();
        for (int x = 0; x < 24; x++) {
            for (int y = 0; y < 16; y++) {
                img.setRGB(x, y, r.nextInt(0xFFFFFF));
            }
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ImageIO.write(img, format, out);
        return out.toByteArray();
    }

    /** Inserts an APP1 "Exif" segment right after the JPEG start marker. */
    static byte[] jpegWithExif(byte[] jpeg, String secret) {
        byte[] payload = ("Exif\0\0" + secret).getBytes(StandardCharsets.ISO_8859_1);
        ByteBuffer out = ByteBuffer.allocate(jpeg.length + 4 + payload.length);
        out.put(jpeg, 0, 2).put((byte) 0xFF).put((byte) 0xE1).putShort((short) (payload.length + 2)).put(payload);
        out.put(jpeg, 2, jpeg.length - 2);
        return out.array();
    }

    /** Inserts a tEXt chunk after the PNG header chunk. */
    static byte[] pngWithText(byte[] png, String text) {
        byte[] data = ("Comment\0" + text).getBytes(StandardCharsets.ISO_8859_1);
        byte[] type = "tEXt".getBytes(StandardCharsets.ISO_8859_1);
        CRC32 crc = new CRC32();
        crc.update(type);
        crc.update(data);
        int afterIhdr = 8 + 12 + 13;
        ByteBuffer out = ByteBuffer.allocate(png.length + 12 + data.length);
        out.put(png, 0, afterIhdr).putInt(data.length).put(type).put(data).putInt((int) crc.getValue());
        out.put(png, afterIhdr, png.length - afterIhdr);
        return out.array();
    }

    private UUID board(AuthPrincipal owner) {
        return TenantContext.callAs(owner.orgId(), () -> boards.create(owner, "image test", null).id());
    }

    @Test
    void storesCleanImagesOnceAndServesTheSameBytes() throws Exception {
        UUID board = board(A);
        byte[] png = picture("png");
        ImageDto first = TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A, board, "display", png));
        ImageDto again = TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A2, board, "display", png));
        assertThat(again.assetId()).isEqualTo(first.assetId());
        assertThat(first.mime()).isEqualTo("image/png");
        byte[] served = TenantContext.callAs(Fixtures.ORG_A, () -> {
            try (var in = assets.content(first.assetId()).stream()) {
                return in.readAllBytes();
            } catch (java.io.IOException e) {
                throw new IllegalStateException(e);
            }
        });
        assertThat(served).isEqualTo(png);
        ImageDto jpeg = TenantContext.callAs(Fixtures.ORG_A, () -> {
            try {
                return images.upload(A, board, "original", picture("jpg"));
            } catch (Exception e) {
                throw new IllegalStateException(e);
            }
        });
        assertThat(jpeg.mime()).isEqualTo("image/jpeg");
        Boolean phi = TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s -> jdbc.queryForObject(
                "select contains_phi and not in_library from assets where id = ?", Boolean.class, first.assetId())));
        assertThat(phi).isTrue();
    }

    @Test
    void refusesImagesThatStillCarryHiddenMetadata() throws Exception {
        UUID board = board(A);
        byte[] exif = jpegWithExif(picture("jpg"), "PATIENT NAME: SECRET PERSON");
        byte[] text = pngWithText(picture("png"), "MRN 12345");
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.JPEG, exif)).isPresent();
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.PNG, text)).isPresent();
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.JPEG, picture("jpg"))).isEmpty();
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.PNG, picture("png"))).isEmpty();
        for (byte[] dirty : new byte[][] {exif, text}) {
            assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A, board, "display", dirty)))
                    .isInstanceOf(ApiException.class).hasMessageContaining("hidden data");
        }
    }

    @Test
    void refusesDataHiddenAfterTheEndOfAnImageOrBetweenJpegScans() throws Exception {
        byte[] png = picture("png");
        byte[] jpeg = picture("jpg");
        byte[] pngPlus = java.util.Arrays.copyOf(png, png.length + 20);
        byte[] jpegPlus = java.util.Arrays.copyOf(jpeg, jpeg.length + 20);
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.PNG, pngPlus)).isPresent();
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.JPEG, jpegPlus)).isPresent();
        // A comment segment placed just before the end marker, i.e. after the scan data.
        byte[] late = new byte[jpeg.length + 8];
        System.arraycopy(jpeg, 0, late, 0, jpeg.length - 2);
        byte[] comment = {(byte) 0xFF, (byte) 0xFE, 0, 6, 'n', 'a', 'm', 'e'};
        System.arraycopy(comment, 0, late, jpeg.length - 2, 8);
        late[late.length - 2] = (byte) 0xFF;
        late[late.length - 1] = (byte) 0xD9;
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.JPEG, late)).contains("JPEG comment");
        // Real progressive and baseline files from the JDK encoder still pass.
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.JPEG, jpeg)).isEmpty();
        assertThat(ImageInspector.findMetadata(ImageInspector.Type.PNG, png)).isEmpty();
    }

    @Test
    void refusesFilesThatAreNotImages() {
        UUID board = board(A);
        byte[] svg = "<svg xmlns='http://www.w3.org/2000/svg'><script>alert(1)</script></svg>".getBytes(StandardCharsets.UTF_8);
        byte[] gif = "GIF89a..............................".getBytes(StandardCharsets.ISO_8859_1);
        byte[] truncatedPng = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, 'I', 'H', 'D', 'R', 0, 0};
        for (byte[] bad : new byte[][] {svg, gif, truncatedPng, new byte[0]}) {
            assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A, board, "display", bad)))
                    .isInstanceOf(ApiException.class);
        }
    }

    @Test
    void viewersAndOtherHospitalsCannotUpload() throws Exception {
        UUID board = board(A);
        byte[] png = picture("png");
        TenantContext.callAs(Fixtures.ORG_A, () -> tx.execute(s -> {
            BoardMember viewer = new BoardMember();
            viewer.setBoardId(board);
            viewer.setUserId(A2.userId());
            viewer.setOrgId(Fixtures.ORG_A);
            viewer.setAccess(BoardAccess.viewer);
            viewer.setAddedBy(A.userId());
            em.persist(viewer);
            return null;
        }));
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A2, board, "display", png)))
                .isInstanceOf(ApiException.class).hasMessageContaining("access");
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_B, () -> images.upload(B, board, "display", png)))
                .isInstanceOf(ApiException.class).hasMessageContaining("not found");
        ImageDto ok = TenantContext.callAs(Fixtures.ORG_A, () -> images.upload(A, board, "display", png));
        assertThatThrownBy(() -> TenantContext.callAs(Fixtures.ORG_B, () -> assets.content(ok.assetId())))
                .isInstanceOf(ApiException.class).hasMessageContaining("not found");
    }
}
