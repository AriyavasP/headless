package linker

import (
	"context"
	"errors"
	"testing"

	"headless/backend/internal/authprov"
	"headless/backend/internal/pgtest"
	"headless/backend/internal/wpauth"
)

func TestPGIdentitiesIntegration(t *testing.T) {
	pool := pgtest.New(t)
	ids := NewPGIdentities(pool)
	ctx := context.Background()

	t.Run("save then find", func(t *testing.T) {
		const provider, subject = "google", "save-find-subject"
		const wpUserID int64 = 1001

		if err := ids.Save(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("Save: %v", err)
		}
		got, ok, err := ids.Find(ctx, provider, subject)
		if err != nil {
			t.Fatalf("Find: %v", err)
		}
		if !ok || got != wpUserID {
			t.Fatalf("Find = (%d, %v), want (%d, true)", got, ok, wpUserID)
		}
	})

	t.Run("same identity for another user conflicts", func(t *testing.T) {
		const provider, subject = "google", "conflict-subject"
		const originalUser int64 = 1101

		if err := ids.Save(ctx, provider, subject, originalUser); err != nil {
			t.Fatalf("Save original: %v", err)
		}
		err := ids.Save(ctx, provider, subject, 1102)
		if !errors.Is(err, errIdentityConflict) {
			t.Fatalf("Save conflicting user error = %v, want %v", err, errIdentityConflict)
		}
		got, ok, err := ids.Find(ctx, provider, subject)
		if err != nil {
			t.Fatalf("Find: %v", err)
		}
		if !ok || got != originalUser {
			t.Fatalf("Find = (%d, %v), want original user %d", got, ok, originalUser)
		}
	})

	t.Run("unproven identity is revoked", func(t *testing.T) {
		const provider, subject = "line", "unproven-subject"
		const wpUserID int64 = 1201

		if err := ids.SaveUnproven(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("SaveUnproven: %v", err)
		}
		has, err := ids.HasUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("HasUnproven: %v", err)
		}
		if !has {
			t.Fatal("HasUnproven = false, want true")
		}
		n, err := ids.RevokeUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("RevokeUnproven: %v", err)
		}
		if n != 1 {
			t.Fatalf("RevokeUnproven removed %d rows, want 1", n)
		}
		has, err = ids.HasUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("HasUnproven after revoke: %v", err)
		}
		if has {
			t.Fatal("HasUnproven after revoke = true, want false")
		}
		_, ok, err := ids.Find(ctx, provider, subject)
		if err != nil {
			t.Fatalf("Find after revoke: %v", err)
		}
		if ok {
			t.Fatal("Find after revoke found the identity")
		}
	})

	t.Run("proven identity is not revoked", func(t *testing.T) {
		const provider, subject = "google", "proven-subject"
		const wpUserID int64 = 1301

		if err := ids.Save(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("Save: %v", err)
		}
		n, err := ids.RevokeUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("RevokeUnproven: %v", err)
		}
		if n != 0 {
			t.Fatalf("RevokeUnproven removed %d rows, want 0", n)
		}
		_, ok, err := ids.Find(ctx, provider, subject)
		if err != nil {
			t.Fatalf("Find: %v", err)
		}
		if !ok {
			t.Fatal("proven identity was removed")
		}
	})

	t.Run("save unproven does not unprove a proven identity", func(t *testing.T) {
		const provider, subject = "google", "proven-stays-subject"
		const wpUserID int64 = 1401

		if err := ids.Save(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("Save: %v", err)
		}
		if err := ids.SaveUnproven(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("SaveUnproven: %v", err)
		}
		has, err := ids.HasUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("HasUnproven: %v", err)
		}
		if has {
			t.Fatal("proven identity became unproven")
		}
		n, err := ids.RevokeUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("RevokeUnproven: %v", err)
		}
		if n != 0 {
			t.Fatalf("RevokeUnproven removed %d rows, want 0", n)
		}
	})

	t.Run("save proves an existing unproven identity", func(t *testing.T) {
		const provider, subject = "line", "becomes-proven-subject"
		const wpUserID int64 = 1501

		if err := ids.SaveUnproven(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("SaveUnproven: %v", err)
		}
		if err := ids.Save(ctx, provider, subject, wpUserID); err != nil {
			t.Fatalf("Save: %v", err)
		}
		has, err := ids.HasUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("HasUnproven: %v", err)
		}
		if has {
			t.Fatal("identity is still unproven after Save")
		}
		n, err := ids.RevokeUnproven(ctx, wpUserID)
		if err != nil {
			t.Fatalf("RevokeUnproven: %v", err)
		}
		if n != 0 {
			t.Fatalf("RevokeUnproven removed %d rows, want 0", n)
		}
		_, ok, err := ids.Find(ctx, provider, subject)
		if err != nil {
			t.Fatalf("Find: %v", err)
		}
		if !ok {
			t.Fatal("proven identity not found")
		}
	})

	t.Run("provider and user pair conflict returns ErrIdentityConflict", func(t *testing.T) {
		const provider = "google"
		const wpUserID int64 = 1601

		if err := ids.Save(ctx, provider, "unique-subject-a", wpUserID); err != nil {
			t.Fatalf("Save first subject: %v", err)
		}
		if err := ids.Save(ctx, provider, "unique-subject-b", wpUserID); !errors.Is(err, ErrIdentityConflict) {
			t.Fatalf("Save second subject error = %v, want %v", err, ErrIdentityConflict)
		}
		if _, ok, err := ids.Find(ctx, provider, "unique-subject-b"); err != nil {
			t.Fatalf("Find second subject: %v", err)
		} else if ok {
			t.Fatal("second subject was saved despite the unique constraint")
		}
		if err := ids.SaveUnproven(ctx, provider, "unique-subject-c", wpUserID); !errors.Is(err, ErrIdentityConflict) {
			t.Fatalf("SaveUnproven second subject error = %v, want %v", err, ErrIdentityConflict)
		}
		if _, ok, err := ids.Find(ctx, provider, "unique-subject-c"); err != nil {
			t.Fatalf("Find third subject: %v", err)
		} else if ok {
			t.Fatal("third subject was saved despite the unique constraint")
		}
	})

	t.Run("ReplaceForUser switches provider subject", func(t *testing.T) {
		const provider = "line"
		const wpUserID int64 = 1701
		const otherUserID int64 = 1702
		const oldSubject = "replace-old-subject"
		const newSubject = "replace-new-subject"
		const otherSubject = "replace-other-user-subject"

		if err := ids.Save(ctx, provider, oldSubject, wpUserID); err != nil {
			t.Fatalf("Save old identity: %v", err)
		}
		if err := ids.Save(ctx, "google", "replace-google-subject", wpUserID); err != nil {
			t.Fatalf("Save other provider identity: %v", err)
		}
		if err := ids.Save(ctx, provider, otherSubject, otherUserID); err != nil {
			t.Fatalf("Save other user identity: %v", err)
		}

		if err := ids.ReplaceForUser(ctx, provider, newSubject, wpUserID); err != nil {
			t.Fatalf("ReplaceForUser: %v", err)
		}
		if _, ok, err := ids.Find(ctx, provider, oldSubject); err != nil {
			t.Fatalf("Find old subject: %v", err)
		} else if ok {
			t.Fatal("old provider identity still exists")
		}
		if got, ok, err := ids.Find(ctx, provider, newSubject); err != nil {
			t.Fatalf("Find new subject: %v", err)
		} else if !ok || got != wpUserID {
			t.Fatalf("Find new subject = (%d, %v), want (%d, true)", got, ok, wpUserID)
		}
		if got, ok, err := ids.Find(ctx, "google", "replace-google-subject"); err != nil {
			t.Fatalf("Find other provider identity: %v", err)
		} else if !ok || got != wpUserID {
			t.Fatalf("Find other provider identity = (%d, %v), want (%d, true)", got, ok, wpUserID)
		}

		var proven bool
		if err := pool.QueryRow(ctx,
			`SELECT email_proven FROM rea_identities WHERE provider = $1 AND subject = $2`,
			provider, newSubject).Scan(&proven); err != nil {
			t.Fatalf("query replacement identity: %v", err)
		}
		if !proven {
			t.Fatal("replacement identity is unproven")
		}

		if err := ids.ReplaceForUser(ctx, provider, otherSubject, wpUserID); !errors.Is(err, ErrIdentityConflict) {
			t.Fatalf("ReplaceForUser with another user's subject error = %v, want %v", err, ErrIdentityConflict)
		}
		if got, ok, err := ids.Find(ctx, provider, newSubject); err != nil {
			t.Fatalf("Find new subject after conflict: %v", err)
		} else if !ok || got != wpUserID {
			t.Fatalf("failed replacement removed current identity: (%d, %v)", got, ok)
		}
		if got, ok, err := ids.Find(ctx, provider, otherSubject); err != nil {
			t.Fatalf("Find other user's subject: %v", err)
		} else if !ok || got != otherUserID {
			t.Fatalf("Find other user's subject = (%d, %v), want (%d, true)", got, ok, otherUserID)
		}
	})
}

func TestPGLinkerResolveAutoLinkIntegration(t *testing.T) {
	pool := pgtest.New(t)
	ids := NewPGIdentities(pool)
	ctx := context.Background()

	wp := wpauth.NewMock()
	const autoEmail = "pg-auto-link@example.com"
	autoID := wp.Add(autoEmail, "pw", "Auto Link", true)

	l := New(ids, wp, map[string]bool{"google": true}).WithUnverifiedSignup("line")

	lineIdentity := authprov.Identity{
		Subject: "pg-line-signup-subject",
		Email:   "pg-line-signup@example.com",
	}
	lineUID, err := l.Resolve(ctx, "line", lineIdentity)
	if err != nil {
		t.Fatalf("Resolve LINE signup: %v", err)
	}
	if lineUID == 0 {
		t.Fatal("Resolve LINE signup returned user 0")
	}
	has, err := ids.HasUnproven(ctx, lineUID)
	if err != nil {
		t.Fatalf("HasUnproven: %v", err)
	}
	if !has {
		t.Fatal("LINE signup did not create an unproven identity")
	}

	googleIdentity := authprov.Identity{
		Subject:       "pg-google-auto-link-subject",
		Email:         autoEmail,
		EmailVerified: true,
	}
	gotUID, err := l.Resolve(ctx, "google", googleIdentity)
	if err != nil {
		t.Fatalf("Resolve Google auto link: %v", err)
	}
	if gotUID != int64(autoID) {
		t.Fatalf("Resolve Google auto link user = %d, want %d", gotUID, autoID)
	}
	linkedUID, ok, err := ids.Find(ctx, "google", googleIdentity.Subject)
	if err != nil {
		t.Fatalf("Find Google identity: %v", err)
	}
	if !ok || linkedUID != int64(autoID) {
		t.Fatalf("Find Google identity = (%d, %v), want (%d, true)", linkedUID, ok, autoID)
	}

	conflictEmail := "pg-auto-link-conflict@example.com"
	conflictID := wp.Add(conflictEmail, "pw", "Auto Link Conflict", true)
	if err := ids.Save(ctx, "google", "pg-google-existing-subject", int64(conflictID)); err != nil {
		t.Fatalf("Save existing Google identity: %v", err)
	}
	conflictLinker := New(ids, wp, map[string]bool{"google": true})
	conflictUID, err := conflictLinker.Resolve(ctx, "google", authprov.Identity{
		Subject:       "pg-google-conflict-subject",
		Email:         conflictEmail,
		EmailVerified: true,
	})
	if !errors.Is(err, ErrNeedsPassword) {
		t.Fatalf("Resolve conflicting Google auto link = (%d, %v), want %v", conflictUID, err, ErrNeedsPassword)
	}
	if _, ok, err := ids.Find(ctx, "google", "pg-google-conflict-subject"); err != nil {
		t.Fatalf("Find conflicting Google identity: %v", err)
	} else if ok {
		t.Fatal("conflicting Google identity was saved")
	}
}

type pgRegisterRecorder struct {
	*wpauth.Mock
	password string
}

func (r *pgRegisterRecorder) Register(ctx context.Context, email, password string) (wpauth.User, error) {
	r.password = password
	return r.Mock.Register(ctx, email, password)
}

func (r *pgRegisterRecorder) RegisterOAuth(ctx context.Context, email, password string, emailVerified bool) (wpauth.User, error) {
	r.password = password
	return r.Mock.RegisterOAuth(ctx, email, password, emailVerified)
}

func TestPGLinkerLinkWithPasswordIntegration(t *testing.T) {
	pool := pgtest.New(t)
	ids := NewPGIdentities(pool)
	ctx := context.Background()

	wp := &pgRegisterRecorder{Mock: wpauth.NewMock()}
	l := New(ids, wp, map[string]bool{"google": true}).WithUnverifiedSignup("line")

	var hookCalls int
	var hookUserID int64
	l.WithOnRevoke(func(_ context.Context, wpUserID int64) error {
		hookCalls++
		hookUserID = wpUserID
		return nil
	})

	const provider = "line"
	identity := authprov.Identity{
		Subject: "pg-line-password-subject",
		Email:   "pg-line-password@example.com",
	}
	uid, err := l.Resolve(ctx, provider, identity)
	if err != nil {
		t.Fatalf("Resolve LINE signup: %v", err)
	}
	has, err := ids.HasUnproven(ctx, uid)
	if err != nil {
		t.Fatalf("HasUnproven after signup: %v", err)
	}
	if !has {
		t.Fatal("LINE signup did not create an unproven identity")
	}
	if wp.password == "" {
		t.Fatal("mock did not capture the registered password")
	}

	linkedUID, err := l.LinkWithPassword(ctx, provider, identity, wp.password)
	if err != nil {
		t.Fatalf("LinkWithPassword: %v", err)
	}
	if linkedUID != uid {
		t.Fatalf("LinkWithPassword user = %d, want %d", linkedUID, uid)
	}
	if hookCalls != 1 {
		t.Fatalf("revoke hook calls = %d, want 1", hookCalls)
	}
	if hookUserID != uid {
		t.Fatalf("revoke hook user = %d, want %d", hookUserID, uid)
	}
	has, err = ids.HasUnproven(ctx, uid)
	if err != nil {
		t.Fatalf("HasUnproven after linking: %v", err)
	}
	if has {
		t.Fatal("unproven LINE identity still exists after LinkWithPassword")
	}

	var proven bool
	if err := pool.QueryRow(ctx,
		`SELECT email_proven FROM rea_identities WHERE provider = $1 AND subject = $2`,
		provider, identity.Subject).Scan(&proven); err != nil {
		t.Fatalf("query LINE identity: %v", err)
	}
	if !proven {
		t.Fatal("LINE identity is not proven after LinkWithPassword")
	}
}
