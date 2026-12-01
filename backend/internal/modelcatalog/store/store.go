// Package store persists the model catalog. Generated SQL types stop at this edge.
package store

import (
	"context"
	"database/sql"
	"encoding/json"
	"errors"
	"fmt"
	"log/slog"
	"strings"
	"time"

	"github.com/postpilot/backend/internal/llm"
	"github.com/postpilot/backend/internal/modelcatalog"
	"github.com/postpilot/backend/internal/modelcatalog/store/sqlc"
	"github.com/postpilot/backend/internal/platform/dbtime"
)

type Store struct {
	writer *sql.DB
	reader *sql.DB
	write  *sqlc.Queries
	read   *sqlc.Queries
	// recommendationsForTx binds the provider context's recommendation rows to one of this
	// store's transactions (ARCH-6). Nil until the composition root attaches it.
	recommendationsForTx func(*sql.Tx) modelcatalog.RecommendationRows
}

func New(writer, reader *sql.DB) *Store {
	return &Store{writer: writer, reader: reader, write: sqlc.New(writer), read: sqlc.New(reader)}
}

// SetRecommendationsForTx attaches the recommendation-set rows at the composition root, so
// the models document can read the sets and replace them in the same transaction as the
// registrations it writes (MODEL-73) without either store importing the other.
func (s *Store) SetRecommendationsForTx(factory func(*sql.Tx) modelcatalog.RecommendationRows) {
	s.recommendationsForTx = factory
}

var errRecommendationsUnwired = errors.New("recommendation-set rows are not attached to the catalog store")

// RecommendationSets reads the stored sets through the attached rows, inside a transaction on
// the reader so the sets and their slots are one consistent read.
func (s *Store) RecommendationSets(ctx context.Context) ([]modelcatalog.StoredSet, error) {
	if s.recommendationsForTx == nil {
		return nil, errRecommendationsUnwired
	}
	tx, err := s.reader.BeginTx(ctx, &sql.TxOptions{ReadOnly: true})
	if err != nil {
		return nil, fmt.Errorf("begin recommendation-set read: %w", err)
	}
	defer tx.Rollback()
	sets, err := s.recommendationsForTx(tx).List(ctx)
	if err != nil {
		return nil, err
	}
	return sets, tx.Commit()
}

func (s *Store) List(ctx context.Context) ([]modelcatalog.Model, error) {
	rows, err := s.read.ListCatalogModels(ctx)
	if err != nil {
		return nil, fmt.Errorf("select catalog models: %w", err)
	}
	registrations, err := s.read.ListCatalogModelPurposes(ctx)
	if err != nil {
		return nil, fmt.Errorf("select catalog model purposes: %w", err)
	}
	byModel := map[string][]registration{}
	for _, row := range registrations {
		byModel[row.ModelID] = append(byModel[row.ModelID], registration{
			Purpose: row.Purpose, ReasoningEffort: row.ReasoningEffort, Level: row.Level,
		})
	}
	out := make([]modelcatalog.Model, 0, len(rows))
	for _, row := range rows {
		model, err := toModel(sqlc.GetCatalogModelRow(row), byModel[row.ModelID])
		if err != nil {
			return nil, err
		}
		out = append(out, model)
	}
	return out, nil
}

// registration is one join row as both read paths carry it: the purpose and the two
// decisions the operator made for THAT purpose.
type registration struct {
	Purpose         string
	ReasoningEffort sql.NullString
	Level           sql.NullString
}

func (s *Store) Get(ctx context.Context, modelID string) (modelcatalog.Model, error) {
	return get(ctx, s.read, modelID)
}

func get(ctx context.Context, q *sqlc.Queries, modelID string) (modelcatalog.Model, error) {
	row, err := q.GetCatalogModel(ctx, modelID)
	if errors.Is(err, sql.ErrNoRows) {
		return modelcatalog.Model{}, modelcatalog.ErrNotFound
	}
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("select catalog model: %w", err)
	}
	stored, err := q.GetCatalogModelPurposes(ctx, modelID)
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("select catalog model purposes: %w", err)
	}
	registrations := make([]registration, 0, len(stored))
	for _, item := range stored {
		registrations = append(registrations, registration{
			Purpose: item.Purpose, ReasoningEffort: item.ReasoningEffort, Level: item.Level,
		})
	}
	return toModel(row, registrations)
}

func (s *Store) Upsert(ctx context.Context, m modelcatalog.Model) error {
	return upsert(ctx, s.write, m)
}

func upsert(ctx context.Context, q *sqlc.Queries, m modelcatalog.Model) error {
	err := q.UpsertCatalogModel(ctx, sqlc.UpsertCatalogModelParams{
		ModelID:                  m.ModelID,
		ProviderSlug:             m.ProviderSlug,
		Label:                    m.Label,
		Vision:                   boolToInt(m.Vision),
		StructuredOutput:         boolToInt(m.StructuredOutput),
		ImageOutput:              boolToInt(m.ImageOutput),
		VideoOutput:              boolToInt(m.VideoOutput),
		VideoInput:               boolToInt(m.VideoInput),
		Reasons:                  boolToInt(m.Reasons),
		ReasoningEfforts:         joinEfforts(m.Efforts),
		ReasoningDefaultEffort:   m.DefaultEffort,
		ReasoningMandatory:       boolToInt(m.Mandatory),
		ReasoningNativeEffort:    boolToInt(m.NativeEffort),
		ReasoningMaxTokens:       boolToInt(m.MaxTokens),
		ContextTokens:            nullInt(m.ContextTokens),
		InputUsdPerMillion:       nullString(m.InputUSDPerMillion),
		OutputUsdPerMillion:      nullString(m.OutputUSDPerMillion),
		ImageOutputUsdPerMillion: nullString(m.ImageOutputUSDPerMillion),
		ImageInputUsd:            nullString(m.ImageInputUSD),
		ChatEndpoint:             boolToInt(m.ChatEndpoint),
		ImagesEndpoint:           boolToInt(m.ImagesEndpoint),
		ImageReferenceMax:        int64(m.ImageReferenceMax),
		PricingCheckedAt:         nullString(m.PricingCheckedAt),
		Listed:                   boolToInt(m.Listed),
		LastSeenAt:               nullTime(m.LastSeenAt),
		CreatedAt:                dbtime.Format(m.CreatedAt),
		UpdatedAt:                dbtime.Format(m.UpdatedAt),
	})
	if err != nil {
		return fmt.Errorf("upsert catalog model: %w", err)
	}
	return nil
}

// Patch reads, applies and writes back in one transaction. The merge happens in Go rather
// than in the SQL because "leave this field alone" and "clear this field" are different
// requests, and a COALESCE cannot tell them apart.
func (s *Store) Patch(ctx context.Context, modelID string, patch modelcatalog.Patch, updatedAt time.Time) (modelcatalog.Model, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("begin patch catalog model: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)

	current, err := get(ctx, q, modelID)
	if err != nil {
		return modelcatalog.Model{}, err
	}
	if patch.Reasoning != nil {
		// An empty effort CLEARS the override rather than storing one: the column goes NULL
		// and the map loses the key, so "no override" is one state in memory and on disk
		// instead of two that read the same only by accident.
		if *patch.Reasoning == llm.ReasoningUnspecified {
			delete(current.Reasoning, patch.Purpose)
		} else {
			if current.Reasoning == nil {
				current.Reasoning = map[modelcatalog.Purpose]llm.ReasoningEffort{}
			}
			current.Reasoning[patch.Purpose] = *patch.Reasoning
		}
	}
	if patch.Level != nil {
		// Same rule as the effort above: an empty level CLEARS it, so "unset" is one state
		// in memory and on disk rather than two that only look alike.
		if *patch.Level == "" {
			delete(current.Levels, patch.Purpose)
		} else {
			if current.Levels == nil {
				current.Levels = map[modelcatalog.Purpose]modelcatalog.Level{}
			}
			current.Levels[patch.Purpose] = *patch.Level
		}
	}
	current.UpdatedAt = updatedAt

	// The UPDATE matching zero rows is the refusal: the join row exists only for a purpose
	// this model is registered to, so an effort cannot be stored where it would never be read.
	n, err := q.UpdateCatalogModelPurposeReasoning(ctx, sqlc.UpdateCatalogModelPurposeReasoningParams{
		ReasoningEffort: nullString(string(current.Reasoning[patch.Purpose])),
		ModelID:         modelID,
		Purpose:         string(patch.Purpose),
	})
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("update catalog model purpose reasoning: %w", err)
	}
	if n == 0 {
		return modelcatalog.Model{}, fmt.Errorf("%w: %s for %s", modelcatalog.ErrPurposeNotRegistered, modelID, patch.Purpose)
	}
	// The level rides the same registration row, so it is written the same way. Both
	// statements run whether or not their half of the patch was set: the value written is
	// the merged current one, so an untouched field is rewritten as what it already was.
	if _, err := q.UpdateCatalogModelPurposeLevel(ctx, sqlc.UpdateCatalogModelPurposeLevelParams{
		Level:   nullString(string(current.Levels[patch.Purpose])),
		ModelID: modelID,
		Purpose: string(patch.Purpose),
	}); err != nil {
		return modelcatalog.Model{}, fmt.Errorf("update catalog model purpose level: %w", err)
	}
	// A curation edit stamps the row, the same way a (de)registration does.
	if err := q.TouchCatalogModelCuration(ctx, sqlc.TouchCatalogModelCurationParams{
		UpdatedAt: dbtime.Format(current.UpdatedAt), ModelID: modelID,
	}); err != nil {
		return modelcatalog.Model{}, fmt.Errorf("touch catalog model: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return modelcatalog.Model{}, fmt.Errorf("commit patch catalog model: %w", err)
	}
	return current, nil
}

// RegisterPurpose writes the row snapshot and the registration together. One transaction,
// so an error between the two writes cannot leave a curated row whose registration
// silently did not stick. Idempotent: re-checking an already-checked box only refreshes
// the snapshot, and the original registration keeps its created_at.
func (s *Store) RegisterPurpose(ctx context.Context, m modelcatalog.Model, purpose modelcatalog.Purpose) error {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin register model purpose: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	if err := upsert(ctx, q, m); err != nil {
		return err
	}
	err = q.AddCatalogModelPurpose(ctx, sqlc.AddCatalogModelPurposeParams{
		ModelID: m.ModelID, Purpose: string(purpose), CreatedAt: dbtime.Format(m.UpdatedAt),
	})
	if err != nil {
		return fmt.Errorf("add catalog model purpose: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit register model purpose: %w", err)
	}
	return nil
}

// DeregisterPurpose removes one registration and stamps updated_at in the same
// transaction — a deregistration is a curation edit. The catalog row itself stays, so the
// operator's curation returns intact on re-registration; the effort override does not,
// because migration 0021 moved it onto the registration row this DELETE removes (MODEL-20).
func (s *Store) DeregisterPurpose(ctx context.Context, modelID string, purpose modelcatalog.Purpose, at time.Time) error {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin deregister model purpose: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	err = q.RemoveCatalogModelPurpose(ctx, sqlc.RemoveCatalogModelPurposeParams{
		ModelID: modelID, Purpose: string(purpose),
	})
	if err != nil {
		return fmt.Errorf("remove catalog model purpose: %w", err)
	}
	if err := q.TouchCatalogModelCuration(ctx, sqlc.TouchCatalogModelCurationParams{
		UpdatedAt: dbtime.Format(at), ModelID: modelID,
	}); err != nil {
		return fmt.Errorf("stamp catalog model curation: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit deregister model purpose: %w", err)
	}
	return nil
}

// SyncPurposes applies registration writes alone: SyncDocument with the sets left as they are.
func (s *Store) SyncPurposes(ctx context.Context, writes []modelcatalog.PurposeWrite, at time.Time) error {
	return s.SyncDocument(ctx, writes, nil, at)
}

// SyncDocument applies a whole document in one transaction (MODEL-53, MODEL-73). The
// registration writes are the same two the single-model path uses, so a paste and a checkbox
// cannot produce different rows: a registration upserts the row snapshot and inserts the
// registration, a deregistration deletes it and takes its effort override with it. When
// `sets` is non-nil the recommendation-set list is replaced in the same transaction, so a
// set using a model this document registers never lands without the registration. Nothing
// is visible to a reader until every write in the document has landed.
func (s *Store) SyncDocument(ctx context.Context, writes []modelcatalog.PurposeWrite, sets *[]modelcatalog.StoredSet, at time.Time) error {
	if sets != nil && s.recommendationsForTx == nil {
		return errRecommendationsUnwired
	}
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin catalog document sync: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	stamp := dbtime.Format(at)
	for _, write := range writes {
		// The purpose CHECK the schema carries cannot catch this one: the registration
		// insert is OR IGNORE, so an unknown purpose would be silently skipped rather than
		// refused. Checking per write, inside the transaction, means a bad one rolls back
		// whatever the document already wrote.
		if _, err := modelcatalog.ParsePurpose(string(write.Purpose)); err != nil {
			return err
		}
		if write.Register {
			if err := upsert(ctx, q, write.Model); err != nil {
				return err
			}
			err = q.AddCatalogModelPurpose(ctx, sqlc.AddCatalogModelPurposeParams{
				ModelID: write.Model.ModelID, Purpose: string(write.Purpose), CreatedAt: stamp,
			})
			if err != nil {
				return fmt.Errorf("add catalog model purpose: %w", err)
			}
			// The level is set for EVERY listed id, not only the ones that moved: the
			// registration insert is OR IGNORE, so this is the statement that makes an
			// already-registered model's grade match the document — and an id-only line
			// clears one that was there (MODEL-59).
			if _, err := q.UpdateCatalogModelPurposeLevel(ctx, sqlc.UpdateCatalogModelPurposeLevelParams{
				Level:   nullString(string(write.Level)),
				ModelID: write.Model.ModelID,
				Purpose: string(write.Purpose),
			}); err != nil {
				return fmt.Errorf("update catalog model purpose level: %w", err)
			}
			continue
		}
		err = q.RemoveCatalogModelPurpose(ctx, sqlc.RemoveCatalogModelPurposeParams{
			ModelID: write.Model.ModelID, Purpose: string(write.Purpose),
		})
		if err != nil {
			return fmt.Errorf("remove catalog model purpose: %w", err)
		}
		if err := q.TouchCatalogModelCuration(ctx, sqlc.TouchCatalogModelCurationParams{
			UpdatedAt: stamp, ModelID: write.Model.ModelID,
		}); err != nil {
			return fmt.Errorf("stamp catalog model curation: %w", err)
		}
	}
	if sets != nil {
		if err := s.recommendationsForTx(tx).Replace(ctx, *sets, at); err != nil {
			return fmt.Errorf("replace recommendation sets: %w", err)
		}
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit catalog document sync: %w", err)
	}
	return nil
}

// RefreshAvailability records what one successful upstream read saw.
//
// Everything is unlisted first, the seen models are put back, and whatever is still
// unlisted loses its registrations — all in the same transaction, so no reader ever
// observes the gap or a hidden-but-registered row (MODEL-20). Only rows that already exist
// are touched: the catalog stores what an operator curated, not the four hundred models
// they did not. The unlisted row is kept; its per-purpose effort goes with the registration,
// as it does on an operator's uncheck.
func (s *Store) RefreshAvailability(ctx context.Context, seen []modelcatalog.Candidate, limitsRead bool, at time.Time) error {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("begin catalog refresh: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)

	if err := q.UnlistAllCatalogModels(ctx); err != nil {
		return fmt.Errorf("unlist catalog models: %w", err)
	}
	stamp := dbtime.Format(at)
	pricingDate := at.UTC().Format(time.DateOnly)
	for _, candidate := range seen {
		err := q.MarkCatalogModelSeen(ctx, sqlc.MarkCatalogModelSeenParams{
			ProviderSlug:             candidate.ProviderSlug,
			Label:                    candidate.Label,
			Vision:                   boolToInt(candidate.Vision),
			StructuredOutput:         boolToInt(candidate.StructuredOutput),
			ImageOutput:              boolToInt(candidate.ImageOutput),
			VideoOutput:              boolToInt(candidate.VideoOutput),
			VideoInput:               boolToInt(candidate.VideoInput),
			Reasons:                  boolToInt(candidate.Reasons),
			ReasoningEfforts:         joinEfforts(candidate.Efforts),
			ReasoningDefaultEffort:   candidate.DefaultEffort,
			ReasoningMandatory:       boolToInt(candidate.Mandatory),
			ReasoningNativeEffort:    boolToInt(candidate.NativeEffort),
			ReasoningMaxTokens:       boolToInt(candidate.MaxTokens),
			ContextTokens:            nullInt(candidate.ContextTokens),
			InputUsdPerMillion:       nullString(candidate.InputUSDPerMillion),
			OutputUsdPerMillion:      nullString(candidate.OutputUSDPerMillion),
			ImageOutputUsdPerMillion: nullString(candidate.ImageOutputUSDPerMillion),
			ImageInputUsd:            nullString(candidate.ImageInputUSD),
			ChatEndpoint:             boolToInt(candidate.ChatEndpoint),
			ImagesEndpoint:           boolToInt(candidate.ImagesEndpoint),
			PricingCheckedAt:         nullString(pricingDate),
			LastSeenAt:               nullString(stamp),
			ModelID:                  candidate.ModelID,
		})
		if err != nil {
			return fmt.Errorf("mark catalog model seen: %w", err)
		}
		if limitsRead {
			err := q.SetCatalogModelImageReferenceMax(ctx, sqlc.SetCatalogModelImageReferenceMaxParams{
				ImageReferenceMax: int64(candidate.ImageReferenceMax),
				ModelID:           candidate.ModelID,
			})
			if err != nil {
				return fmt.Errorf("set catalog model image reference max: %w", err)
			}
		}
	}
	// Stamp before deleting: the stamp's predicate is "still has a registration".
	if err := q.TouchUnlistedRegisteredCatalogModels(ctx, stamp); err != nil {
		return fmt.Errorf("stamp delisted catalog models: %w", err)
	}
	if err := q.DeregisterUnlistedCatalogModels(ctx); err != nil {
		return fmt.Errorf("deregister delisted catalog models: %w", err)
	}
	if err := tx.Commit(); err != nil {
		return fmt.Errorf("commit catalog refresh: %w", err)
	}
	return nil
}

func toModel(row sqlc.GetCatalogModelRow, registrations []registration) (modelcatalog.Model, error) {
	created, err := dbtime.Parse(row.CreatedAt)
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("parse catalog model created_at: %w", err)
	}
	updated, err := dbtime.Parse(row.UpdatedAt)
	if err != nil {
		return modelcatalog.Model{}, fmt.Errorf("parse catalog model updated_at: %w", err)
	}
	var lastSeen time.Time
	if row.LastSeenAt.Valid {
		lastSeen, err = dbtime.Parse(row.LastSeenAt.String)
		if err != nil {
			return modelcatalog.Model{}, fmt.Errorf("parse catalog model last_seen_at: %w", err)
		}
	}
	parsed, err := parseRegistrations(row.ModelID, registrations)
	if err != nil {
		return modelcatalog.Model{}, err
	}
	return modelcatalog.Model{
		ModelID:          row.ModelID,
		ProviderSlug:     row.ProviderSlug,
		Label:            row.Label,
		Vision:           row.Vision == 1,
		StructuredOutput: row.StructuredOutput == 1,
		ImageOutput:      row.ImageOutput == 1,
		VideoOutput:      row.VideoOutput == 1,
		VideoInput:       row.VideoInput == 1,
		ReasoningCapability: modelcatalog.ReasoningCapability{
			Reasons:       row.Reasons == 1,
			Efforts:       splitEfforts(row.ReasoningEfforts),
			DefaultEffort: row.ReasoningDefaultEffort,
			Mandatory:     row.ReasoningMandatory == 1,
			NativeEffort:  row.ReasoningNativeEffort == 1,
			MaxTokens:     row.ReasoningMaxTokens == 1,
		},
		ContextTokens:            row.ContextTokens.Int64,
		InputUSDPerMillion:       row.InputUsdPerMillion.String,
		OutputUSDPerMillion:      row.OutputUsdPerMillion.String,
		ImageOutputUSDPerMillion: row.ImageOutputUsdPerMillion.String,
		ImageInputUSD:            row.ImageInputUsd.String,
		ChatEndpoint:             row.ChatEndpoint == 1,
		ImagesEndpoint:           row.ImagesEndpoint == 1,
		ImageReferenceMax:        int(row.ImageReferenceMax),
		PricingCheckedAt:         row.PricingCheckedAt.String,
		Reasoning:                parsed.Reasoning,
		Levels:                   parsed.Levels,
		Purposes:                 parsed.Purposes,
		Listed:                   row.Listed == 1,
		LastSeenAt:               lastSeen,
		CreatedAt:                created,
		UpdatedAt:                updated,
	}, nil
}

// registrations is what the join rows say once parsed: which purposes the model serves and
// the two per-registration decisions the operator made for each.
type registrations struct {
	Purposes  []modelcatalog.Purpose
	Reasoning map[modelcatalog.Purpose]llm.ReasoningEffort
	Levels    map[modelcatalog.Purpose]modelcatalog.Level
}

// parseRegistrations maps the join rows into that shape. Every column CHECK refuses
// anything else, so a failure means the row was written by something other than this code.
func parseRegistrations(modelID string, rows []registration) (registrations, error) {
	out := registrations{Purposes: make([]modelcatalog.Purpose, 0, len(rows))}
	for _, row := range rows {
		purpose, err := modelcatalog.ParsePurpose(row.Purpose)
		if err != nil {
			return registrations{}, fmt.Errorf("catalog model %s: %w", modelID, err)
		}
		out.Purposes = append(out.Purposes, purpose)
		if row.ReasoningEffort.Valid {
			effort := llm.ReasoningEffort(row.ReasoningEffort.String)
			if !effort.Valid() {
				return registrations{}, fmt.Errorf("catalog model %s %s: unknown reasoning_effort %q", modelID, purpose, row.ReasoningEffort.String)
			}
			if out.Reasoning == nil {
				out.Reasoning = map[modelcatalog.Purpose]llm.ReasoningEffort{}
			}
			out.Reasoning[purpose] = effort
		}
		if row.Level.Valid {
			level, err := modelcatalog.ParseLevel(row.Level.String)
			if err != nil {
				return registrations{}, fmt.Errorf("catalog model %s %s: %w", modelID, purpose, err)
			}
			if out.Levels == nil {
				out.Levels = map[modelcatalog.Purpose]modelcatalog.Level{}
			}
			out.Levels[purpose] = level
		}
	}
	// The join rows arrive in column order; the domain order is the display order.
	modelcatalog.SortPurposes(out.Purposes)
	return out, nil
}

func boolToInt(value bool) int64 {
	if value {
		return 1
	}
	return 0
}

func nullString(value string) sql.NullString {
	return sql.NullString{String: value, Valid: value != ""}
}

func nullInt(value int64) sql.NullInt64 {
	return sql.NullInt64{Int64: value, Valid: value != 0}
}

func nullTime(value time.Time) sql.NullString {
	if value.IsZero() {
		return sql.NullString{}
	}
	return sql.NullString{String: dbtime.Format(value), Valid: true}
}

var _ modelcatalog.Store = (*Store)(nil)

// joinEfforts / splitEfforts are the whole storage form of the effort list: read whole,
// written whole, never joined and never queried by element (see the query file's header).
//
// JSON rather than a delimiter, because the column's entire claim is that it holds what the
// source published VERBATIM: a delimiter would silently split any future value containing it,
// and the admin would then offer a value the source never listed. The order survives, because
// that order is the order a selector offers the values in.
//
// An empty list is the empty string, not "[]", so the column's DEFAULT ” already reads as
// UNKNOWN for every row written before this data existed.
func joinEfforts(efforts []string) string {
	if len(efforts) == 0 {
		return ""
	}
	encoded, err := json.Marshal(efforts)
	if err != nil {
		// []string cannot fail to marshal; a failure here would be a corrupted heap.
		slog.Error("encode reasoning efforts failed", "err", err)
		return ""
	}
	return string(encoded)
}

// splitEfforts is deliberately forgiving: an unparseable value reads as UNKNOWN rather than
// failing the whole catalog read, which would take the admin screen down over one column.
func splitEfforts(value string) []string {
	if strings.TrimSpace(value) == "" {
		return nil
	}
	var efforts []string
	if err := json.Unmarshal([]byte(value), &efforts); err != nil {
		slog.Warn("unreadable reasoning efforts column", "value", value, "err", err)
		return nil
	}
	return efforts
}

// ListCombos reads the estimator assignments. The read runs on the writer for the same
// reason the catalog's other curation reads do: an operator screen must see its own write.
func (s *Store) ListCombos(ctx context.Context) ([]modelcatalog.ComboAssignment, error) {
	rows, err := s.write.ListEstimatorCombos(ctx)
	if err != nil {
		return nil, fmt.Errorf("list estimator combos: %w", err)
	}
	out := make([]modelcatalog.ComboAssignment, 0, len(rows))
	for _, row := range rows {
		out = append(out, modelcatalog.ComboAssignment{
			Combo:          modelcatalog.Combo(row.Combo),
			ObserveModelID: row.ObserveModelID,
			WriteModelID:   row.WriteModelID,
		})
	}
	return out, nil
}

func (s *Store) AssignCombo(ctx context.Context, a modelcatalog.ComboAssignment, at time.Time) error {
	err := s.write.AssignEstimatorCombo(ctx, sqlc.AssignEstimatorComboParams{
		Combo:          string(a.Combo),
		ObserveModelID: a.ObserveModelID,
		WriteModelID:   a.WriteModelID,
		UpdatedAt:      dbtime.Format(at),
	})
	if err != nil {
		return fmt.Errorf("assign estimator combo: %w", err)
	}
	return nil
}
