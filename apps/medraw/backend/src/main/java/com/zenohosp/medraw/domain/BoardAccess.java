package com.zenohosp.medraw.domain;

/** Matches Postgres enum board_access; ordered weakest to strongest. */
public enum BoardAccess {
    viewer, commenter, editor, owner;

    public boolean atLeast(BoardAccess other) {
        return ordinal() >= other.ordinal();
    }

    public boolean canEdit() {
        return atLeast(editor);
    }
}
