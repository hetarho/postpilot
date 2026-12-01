package migrations_test

import (
	"context"
	"os"
	"path/filepath"
	"testing"

	"github.com/postpilot/backend/internal/platform/db"
	"github.com/pressly/goose/v3"
)

// THUMB-15: migration 0178 keeps only the newest ready sample photo of each account, leaves
// pending rows alone, and from then on refuses a second ready row.
func TestThumbnailPhotoMigrationKeepsTheNewestReadyPhotoPerAccount(t *testing.T) {
	ctx := context.Background()
	handle, err := db.Open(filepath.Join(t.TempDir(), "photos.db"))
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { handle.Close() })
	provider, err := goose.NewProvider(goose.DialectSQLite3, handle.Writer, os.DirFS("."), goose.WithLogger(goose.NopLogger()))
	if err != nil {
		t.Fatal(err)
	}
	if _, err = provider.UpTo(ctx, 177); err != nil {
		t.Fatal(err)
	}
	exec := func(query string, args ...any) {
		t.Helper()
		if _, err := handle.Writer.ExecContext(ctx, query, args...); err != nil {
			t.Fatal(err)
		}
	}
	for _, u := range []string{"alice", "bob"} {
		exec("INSERT INTO users(id,password_hash,created_at) VALUES(?,'hash','now')", u)
	}
	photo := func(id, user, status, confirmed string) {
		t.Helper()
		var at any
		if confirmed != "" {
			at = confirmed
		}
		exec("INSERT INTO thumbnail_photos(id,user_id,filename,object_key,content_type,status,put_expires_at,created_at,confirmed_at) VALUES(?,?,'f.jpg',?,'image/jpeg',?,'t','t',?)",
			id, user, "k/"+id, status, at)
	}
	photo("a-old", "alice", "ready", "2026-12-01T09:00:00Z")
	photo("a-new", "alice", "ready", "2026-12-01T10:00:00Z")
	photo("a-mid", "alice", "ready", "2026-12-01T09:30:00Z")
	photo("a-pending", "alice", "pending", "")
	photo("b-only", "bob", "ready", "2026-11-01T09:00:00Z")

	if _, err = provider.UpTo(ctx, 178); err != nil {
		t.Fatal(err)
	}
	rows, err := handle.Reader.Query("SELECT id FROM thumbnail_photos ORDER BY id")
	if err != nil {
		t.Fatal(err)
	}
	defer rows.Close()
	var got []string
	for rows.Next() {
		var id string
		if err := rows.Scan(&id); err != nil {
			t.Fatal(err)
		}
		got = append(got, id)
	}
	if want := []string{"a-new", "a-pending", "b-only"}; len(got) != len(want) || got[0] != want[0] || got[1] != want[1] || got[2] != want[2] {
		t.Fatalf("rows after the migration = %v, want %v", got, want)
	}
	if _, err = handle.Writer.Exec("UPDATE thumbnail_photos SET status='ready',confirmed_at='x' WHERE id='a-pending'"); err == nil {
		t.Fatal("a second ready photo for one account was accepted")
	}
}
