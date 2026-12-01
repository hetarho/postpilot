package rpc

import (
	"errors"
	"testing"

	"connectrpc.com/connect"

	postpilotv1 "github.com/postpilot/backend/internal/gen/postpilot/v1"
	"github.com/postpilot/backend/internal/thumbnail"
)

// Every refusal has a stable code and reason, and an unknown template reads as NotFound.
func TestConnectCodesAndStableReasons(t *testing.T) {
	for name, tc := range map[string]struct {
		err    error
		code   connect.Code
		reason string
	}{
		"not found":     {thumbnail.ErrNotFound, connect.CodeNotFound, "THUMBNAIL_TEMPLATE_NOT_FOUND"},
		"blank name":    {thumbnail.ErrNameRequired, connect.CodeInvalidArgument, "THUMBNAIL_TEMPLATE_NAME_REQUIRED"},
		"name taken":    {thumbnail.ErrNameTaken, connect.CodeAlreadyExists, "THUMBNAIL_TEMPLATE_NAME_TAKEN"},
		"blank request": {thumbnail.ErrRequestRequired, connect.CodeInvalidArgument, "THUMBNAIL_REQUEST_REQUIRED"},
		"bad words":     {thumbnail.ErrWordsInvalid, connect.CodeInvalidArgument, "THUMBNAIL_WORDS_INVALID"},
		"post unknown":  {thumbnail.ErrPostNotFound, connect.CodeNotFound, "POST_NOT_FOUND"},
		"post locked":   {thumbnail.ErrPostLocked, connect.CodeFailedPrecondition, "POST_PUBLISHED_LOCKED"},
		"photo unknown": {thumbnail.ErrPhotoNotFound, connect.CodeNotFound, "UPLOAD_NOT_FOUND"},
		"photo invalid": {thumbnail.ErrPhotoInvalid, connect.CodeInvalidArgument, "UPLOAD_INVALID"},
		"not landed":    {thumbnail.ErrPhotoNotLanded, connect.CodeFailedPrecondition, "UPLOAD_OBJECT_MISSING"},
		"too long":      {&thumbnail.FieldTooLongError{Field: "request", Chars: 501, Max: 500}, connect.CodeInvalidArgument, "THUMBNAIL_FIELD_TOO_LONG"},
	} {
		t.Run(name, func(t *testing.T) {
			mapped := toConnectError("op", tc.err)
			if connect.CodeOf(mapped) != tc.code {
				t.Fatalf("code = %v, want %v", connect.CodeOf(mapped), tc.code)
			}
			var ce *connect.Error
			if !errors.As(mapped, &ce) || len(ce.Details()) != 1 {
				t.Fatalf("want one typed detail, got %v", mapped)
			}
			value, err := ce.Details()[0].Value()
			if err != nil {
				t.Fatal(err)
			}
			detail := value.(*postpilotv1.AppErrorDetail)
			if detail.GetReason() != tc.reason {
				t.Fatalf("reason = %q, want %q", detail.GetReason(), tc.reason)
			}
			if tc.reason == "THUMBNAIL_FIELD_TOO_LONG" {
				p := detail.GetParams()
				if p["field"] != "request" || p["max"] != "500" || p["actual"] != "501" {
					t.Fatalf("params = %v", p)
				}
			}
		})
	}
}

// The mirror of the proto enum has no fallback: unspecified is refused.
func TestWordsMappingIsTotalAndRefusesTheUnspecified(t *testing.T) {
	for value, name := range postpilotv1.ThumbnailWords_name {
		w := postpilotv1.ThumbnailWords(value)
		got, err := fromProtoWords(w)
		if w == postpilotv1.ThumbnailWords_THUMBNAIL_WORDS_UNSPECIFIED {
			if err == nil {
				t.Errorf("%s was accepted as %q", name, got)
			}
			continue
		}
		if err != nil || toProtoWords(got) != w {
			t.Errorf("%s did not round-trip: %q, %v", name, got, err)
		}
	}
}
