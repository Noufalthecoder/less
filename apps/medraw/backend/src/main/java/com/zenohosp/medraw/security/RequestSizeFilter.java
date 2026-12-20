package com.zenohosp.medraw.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.web.filter.OncePerRequestFilter;

/**
 * Refuses oversized request bodies before anything is read into memory. Only the two upload routes and the
 * sync server's binary writes may be large; every JSON request is a few hundred bytes. Without this, anyone
 * could post tens of megabytes of JSON to a public endpoint and exhaust the small heap.
 */
public class RequestSizeFilter extends OncePerRequestFilter {

    static final long JSON_LIMIT = 64 * 1024;
    static final long BINARY_LIMIT = 34L * 1024 * 1024;

    @Override
    protected void doFilterInternal(HttpServletRequest req, HttpServletResponse res, FilterChain chain)
            throws ServletException, IOException {
        long length = req.getContentLengthLong();
        String type = req.getContentType() == null ? "" : req.getContentType().toLowerCase();
        boolean large = type.startsWith("multipart/form-data") || type.startsWith("application/octet-stream");
        if (length > (large ? BINARY_LIMIT : JSON_LIMIT)) {
            res.sendError(HttpServletResponse.SC_REQUEST_ENTITY_TOO_LARGE);
            return;
        }
        // A chunked body has no declared length; wrap it so reading stops at the limit instead of at the heap.
        chain.doFilter(length < 0 && !large ? new CappedRequest(req, JSON_LIMIT) : req, res);
    }

    /** Request whose body can be read only up to a fixed number of bytes. */
    private static final class CappedRequest extends jakarta.servlet.http.HttpServletRequestWrapper {
        private final long limit;

        CappedRequest(HttpServletRequest request, long limit) {
            super(request);
            this.limit = limit;
        }

        @Override
        public jakarta.servlet.ServletInputStream getInputStream() throws IOException {
            jakarta.servlet.ServletInputStream in = super.getInputStream();
            return new jakarta.servlet.ServletInputStream() {
                private long read;

                @Override
                public int read() throws IOException {
                    int b = in.read();
                    if (b >= 0 && ++read > limit) {
                        throw new IOException("request body too large");
                    }
                    return b;
                }

                @Override
                public int read(byte[] buf, int off, int len) throws IOException {
                    int n = in.read(buf, off, len);
                    if (n > 0 && (read += n) > limit) {
                        throw new IOException("request body too large");
                    }
                    return n;
                }

                @Override
                public boolean isFinished() {
                    return in.isFinished();
                }

                @Override
                public boolean isReady() {
                    return in.isReady();
                }

                @Override
                public void setReadListener(jakarta.servlet.ReadListener listener) {
                    in.setReadListener(listener);
                }
            };
        }
    }
}
