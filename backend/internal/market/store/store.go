// Package store persists the market context. Generated SQL types stop at this edge.
package store

import (
	"context"
	"database/sql"
	"errors"
	"fmt"

	"github.com/postpilot/backend/internal/market"
	"github.com/postpilot/backend/internal/market/store/sqlc"
	"github.com/postpilot/backend/internal/platform/dbtime"
)

type Store struct {
	writer *sql.DB
	write  *sqlc.Queries
	read   *sqlc.Queries
}

func New(writer, reader *sql.DB) *Store {
	return &Store{writer: writer, write: sqlc.New(writer), read: sqlc.New(reader)}
}

// Insert assigns the sharer's handle on their first share and stores the listing with its
// examples, all in one transaction.
func (s *Store) Insert(ctx context.Context, userID string, l market.Listing) (market.Listing, error) {
	tx, err := s.writer.BeginTx(ctx, nil)
	if err != nil {
		return market.Listing{}, fmt.Errorf("begin insert market listing: %w", err)
	}
	defer tx.Rollback()
	q := s.write.WithTx(tx)
	handle, err := q.GetMarketHandle(ctx, userID)
	if errors.Is(err, sql.ErrNoRows) {
		handle, err = q.InsertMarketHandle(ctx, userID)
	}
	if err != nil {
		return market.Listing{}, fmt.Errorf("market handle: %w", err)
	}
	params := sqlc.InsertMarketListingParams{
		ID: l.ID, UserID: userID, Kind: string(l.Kind), Name: l.Name, Category: string(l.Category),
		CreatedAt: dbtime.Format(l.SharedAt),
	}
	if l.Kind == market.KindStructure {
		params.Body, params.TitleArea = text(l.Body), text(l.TitleArea)
	} else {
		params.Request, params.Words, params.CustomWords = text(l.Request), text(l.Words), text(l.CustomWords)
	}
	if err := q.InsertMarketListing(ctx, params); err != nil {
		return market.Listing{}, fmt.Errorf("insert market listing: %w", err)
	}
	for _, e := range l.Examples {
		if err := q.InsertMarketListingExample(ctx, sqlc.InsertMarketListingExampleParams{
			ListingID: l.ID, Position: int64(e.Position), BeforeKey: e.BeforeKey, AfterKey: e.AfterKey, Words: e.Words,
		}); err != nil {
			return market.Listing{}, fmt.Errorf("insert market listing example: %w", err)
		}
	}
	if err := tx.Commit(); err != nil {
		return market.Listing{}, fmt.Errorf("commit insert market listing: %w", err)
	}
	l.HandleNumber = int(handle)
	return l, nil
}

func (s *Store) List(ctx context.Context, f market.Filter) ([]market.Listing, error) {
	rows, err := s.read.ListMarketListings(ctx, sqlc.ListMarketListingsParams{Kind: string(f.Kind), Category: string(f.Category), Query: f.Query})
	if err != nil {
		return nil, fmt.Errorf("list market listings: %w", err)
	}
	examples, err := s.read.ListMarketListingExamples(ctx, sqlc.ListMarketListingExamplesParams{Kind: string(f.Kind), Category: string(f.Category), Query: f.Query})
	if err != nil {
		return nil, fmt.Errorf("list market listing examples: %w", err)
	}
	byListing := make(map[string][]market.Example, len(rows))
	for _, e := range examples {
		byListing[e.ListingID] = append(byListing[e.ListingID], toExample(e))
	}
	out := make([]market.Listing, 0, len(rows))
	for _, row := range rows {
		l, err := toListing(sqlc.GetMarketListingRow(row))
		if err != nil {
			return nil, err
		}
		l.Examples = byListing[row.ID]
		out = append(out, l)
	}
	return out, nil
}

func (s *Store) Get(ctx context.Context, id string) (market.Listing, error) {
	row, err := s.read.GetMarketListing(ctx, id)
	if errors.Is(err, sql.ErrNoRows) {
		return market.Listing{}, market.ErrNotFound
	}
	if err != nil {
		return market.Listing{}, fmt.Errorf("select market listing: %w", err)
	}
	l, err := toListing(row)
	if err != nil {
		return market.Listing{}, err
	}
	examples, err := s.read.ListMarketListingExamplesOf(ctx, id)
	if err != nil {
		return market.Listing{}, fmt.Errorf("list market listing examples: %w", err)
	}
	for _, e := range examples {
		l.Examples = append(l.Examples, toExample(e))
	}
	return l, nil
}

func toListing(row sqlc.GetMarketListingRow) (market.Listing, error) {
	shared, err := dbtime.Parse(row.CreatedAt)
	if err != nil {
		return market.Listing{}, fmt.Errorf("market listing %s created_at: %w", row.ID, err)
	}
	return market.Listing{
		ID: row.ID, Kind: market.Kind(row.Kind), Name: row.Name, Category: market.Category(row.Category),
		HandleNumber: int(row.HandleNumber), ImportCount: int(row.ImportCount), SharedAt: shared,
		Body: row.Body.String, TitleArea: row.TitleArea.String,
		Request: row.Request.String, Words: row.Words.String, CustomWords: row.CustomWords.String,
	}, nil
}

func toExample(row sqlc.MarketListingExample) market.Example {
	return market.Example{Position: int(row.Position), BeforeKey: row.BeforeKey, AfterKey: row.AfterKey, Words: row.Words}
}

// text stores a field of the listing's own kind; the other kind's columns stay NULL.
func text(value string) sql.NullString { return sql.NullString{String: value, Valid: true} }
