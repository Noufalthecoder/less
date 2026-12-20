package com.zenohosp.medraw.service;

import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.nio.charset.StandardCharsets;
import java.util.Optional;
import java.util.Set;

/**
 * Looks only at container structure (never decodes pixels): tells PNG / JPEG / WebP apart by signature
 * and finds hidden metadata blocks (EXIF, XMP, IPTC, text comments) that must be stripped before upload.
 */
public final class ImageInspector {

    public enum Type {
        PNG("image/png"), JPEG("image/jpeg"), WEBP("image/webp");

        public final String mime;

        Type(String mime) {
            this.mime = mime;
        }
    }

    private static final byte[] PNG_SIG = {(byte) 0x89, 'P', 'N', 'G', 0x0D, 0x0A, 0x1A, 0x0A};
    private static final Set<String> PNG_METADATA = Set.of("tEXt", "zTXt", "iTXt", "eXIf", "tIME");
    private static final Set<String> WEBP_METADATA = Set.of("EXIF", "XMP ");

    private ImageInspector() {
    }

    public static Optional<Type> sniff(byte[] d) {
        if (d == null || d.length < 16) {
            return Optional.empty();
        }
        if (startsWith(d, 0, PNG_SIG)) {
            return Optional.of(Type.PNG);
        }
        if ((d[0] & 0xFF) == 0xFF && (d[1] & 0xFF) == 0xD8 && (d[2] & 0xFF) == 0xFF) {
            return Optional.of(Type.JPEG);
        }
        if (ascii(d, 0, 4).equals("RIFF") && ascii(d, 8, 4).equals("WEBP")) {
            return Optional.of(Type.WEBP);
        }
        return Optional.empty();
    }

    /** Name of the first metadata block found, or empty when the file is clean. Malformed files count as not clean. */
    public static Optional<String> findMetadata(Type type, byte[] d) {
        try {
            return switch (type) {
                case PNG -> png(d);
                case JPEG -> jpeg(d);
                case WEBP -> webp(d);
            };
        } catch (RuntimeException e) {
            return Optional.of("unreadable structure");
        }
    }

    private static Optional<String> png(byte[] d) {
        int pos = PNG_SIG.length;
        while (pos + 12 <= d.length) {
            long length = Integer.toUnsignedLong(ByteBuffer.wrap(d, pos, 4).getInt());
            String name = ascii(d, pos + 4, 4);
            if (PNG_METADATA.contains(name)) {
                return Optional.of("PNG " + name);
            }
            long next = pos + 12 + length;
            if (next > d.length) {
                return Optional.of("truncated PNG");
            }
            if (name.equals("IEND")) {
                // Nothing may follow the end chunk: appended bytes are invisible to viewers but still travel.
                return next == d.length ? Optional.empty() : Optional.of("data after the end of the PNG");
            }
            pos = (int) next;
        }
        return Optional.of("truncated PNG");
    }

    /**
     * Walks every segment up to the end marker, including the markers that sit between the scans of a
     * progressive JPEG, so a metadata block cannot hide after the first scan or behind the end of the image.
     */
    private static Optional<String> jpeg(byte[] d) {
        int pos = 2;
        while (pos + 2 <= d.length) {
            if ((d[pos] & 0xFF) != 0xFF) {
                return Optional.of("malformed JPEG");
            }
            int marker = d[pos + 1] & 0xFF;
            if (marker == 0xFF) {
                pos++;
                continue;
            }
            if (marker == 0xD9) {
                return pos + 2 == d.length ? Optional.empty() : Optional.of("data after the end of the JPEG");
            }
            if (marker == 0xE1) {
                return Optional.of("JPEG EXIF/XMP (APP1)");
            }
            if (marker == 0xED) {
                return Optional.of("JPEG IPTC (APP13)");
            }
            if (marker == 0xFE) {
                return Optional.of("JPEG comment");
            }
            if (marker >= 0xD0 && marker <= 0xD7 || marker == 0x01) {
                pos += 2;
                continue;
            }
            if (pos + 4 > d.length) {
                return Optional.of("truncated JPEG");
            }
            int length = ((d[pos + 2] & 0xFF) << 8) | (d[pos + 3] & 0xFF);
            if (length < 2) {
                return Optional.of("malformed JPEG");
            }
            pos += 2 + length;
            if (marker == 0xDA) {
                // Entropy-coded data follows a scan header: skip to the next real marker (FF00 and RSTn are data).
                while (pos + 1 < d.length) {
                    if ((d[pos] & 0xFF) == 0xFF) {
                        int next = d[pos + 1] & 0xFF;
                        if (next != 0x00 && !(next >= 0xD0 && next <= 0xD7) && next != 0xFF) {
                            break;
                        }
                    }
                    pos++;
                }
            }
        }
        return Optional.of("truncated JPEG");
    }

    private static Optional<String> webp(byte[] d) {
        int pos = 12;
        while (pos + 8 <= d.length) {
            String name = ascii(d, pos, 4);
            if (WEBP_METADATA.contains(name)) {
                return Optional.of("WebP " + name.trim());
            }
            long size = Integer.toUnsignedLong(ByteBuffer.wrap(d, pos + 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt());
            long next = pos + 8 + size + (size & 1);
            if (next > d.length) {
                return Optional.of("truncated WebP");
            }
            pos = (int) next;
        }
        long declared = 8 + Integer.toUnsignedLong(ByteBuffer.wrap(d, 4, 4).order(ByteOrder.LITTLE_ENDIAN).getInt());
        return pos == d.length && declared == d.length ? Optional.empty() : Optional.of("data after the end of the WebP");
    }

    private static boolean startsWith(byte[] d, int at, byte[] prefix) {
        for (int i = 0; i < prefix.length; i++) {
            if (d[at + i] != prefix[i]) {
                return false;
            }
        }
        return true;
    }

    private static String ascii(byte[] d, int at, int len) {
        return new String(d, at, len, StandardCharsets.ISO_8859_1);
    }
}
