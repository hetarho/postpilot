package db

import "testing"

// MODEL r47 (T940): 172 admits the thumbnail stage in both stage CHECKs and keeps every
// existing observe/write/analyze selection and recommendation slot as it stood.
func TestMigration0172AddsThumbnailStageKeepingSelections(t *testing.T) {
	h := openTemp(t)
	ctx := t.Context()
	if err := migrate(ctx, h.Writer, migrationsBefore(t, "0172_")); err != nil {
		t.Fatal(err)
	}
	const at = "2026-12-01T00:00:00Z"
	if _, err := h.Writer.Exec(`INSERT INTO users(id,password_hash,created_at) VALUES('alice','h','` + at + `')`); err != nil {
		t.Fatal(err)
	}
	for _, row := range [][2]string{{"observe", "active"}, {"observe", "candidate_c"}, {"write", "active"}, {"analyze", "active"}} {
		if _, err := h.Writer.Exec(`INSERT INTO model_selections(user_id,stage,slot,provider_id,model_id,updated_at) VALUES('alice',?,?,'openrouter','m/'||?,?)`,
			row[0], row[1], row[0]+row[1], at); err != nil {
			t.Fatal(err)
		}
	}
	if _, err := h.Writer.Exec(`INSERT INTO model_selections(user_id,stage,slot,provider_id,model_id,updated_at) VALUES('alice','thumbnail','active','openrouter','m/x',?)`, at); err == nil {
		t.Fatal("the pre-172 CHECK admitted a thumbnail selection")
	}
	if err := Migrate(ctx, h.Writer); err != nil {
		t.Fatal(err)
	}
	var selections, slots int
	if err := h.Reader.QueryRow(`SELECT count(*) FROM model_selections WHERE user_id='alice' AND model_id='m/'||stage||slot AND updated_at=?`, at).Scan(&selections); err != nil || selections != 4 {
		t.Fatalf("existing selections lost: %d %v", selections, err)
	}
	if err := h.Reader.QueryRow(`SELECT count(*) FROM recommendation_set_slots WHERE set_id='balanced-2026-08'`).Scan(&slots); err != nil || slots != 7 {
		t.Fatalf("seeded recommendation slots lost: %d %v", slots, err)
	}
	if _, err := h.Writer.Exec(`INSERT INTO model_selections(user_id,stage,slot,provider_id,model_id,updated_at) VALUES('alice','thumbnail','active','openrouter','m/x',?)`, at); err != nil {
		t.Fatalf("a thumbnail selection is refused: %v", err)
	}
	if _, err := h.Writer.Exec(`INSERT INTO model_selections(user_id,stage,slot,provider_id,model_id,updated_at) VALUES('alice','video','active','openrouter','m/x',?)`, at); err == nil {
		t.Fatal("an unknown stage was admitted")
	}
	if _, err := h.Writer.Exec(`INSERT INTO recommendation_set_slots(set_id,stage,slot,provider_id,model_id) VALUES('balanced-2026-08','thumbnail','candidate_a','openrouter','m/x')`); err == nil {
		t.Fatal("a thumbnail recommendation pair slot was admitted")
	}
}
