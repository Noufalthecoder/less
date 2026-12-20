package com.zenohosp.medraw.security;

public class ApiException extends RuntimeException {

    private final int status;
    private final String code;

    public ApiException(int status, String message) {
        this(status, message, null);
    }

    /** code is a stable word the web app can act on; the message is for people. */
    public ApiException(int status, String message, String code) {
        super(message);
        this.status = status;
        this.code = code;
    }

    public String code() {
        return code;
    }

    public int status() {
        return status;
    }

    public static ApiException notFound(String what) {
        return new ApiException(404, what + " not found");
    }

    public static ApiException forbidden() {
        return new ApiException(403, "you do not have access to this");
    }
}
