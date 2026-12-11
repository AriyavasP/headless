package linker

import (
	"context"
	"errors"
	"testing"

	"headless/backend/internal/authprov"
	"headless/backend/internal/wpauth"
)

func TestResolve(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}

	t.Run("existing identity", func(t *testing.T) {
		ids := NewMemoryIdentities()
		_ = ids.Save(ctx, "google", "sub1", 42)
		l := New(ids, wpauth.NewMock(), trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub1", Email: "x@y.com", EmailVerified: true})
		if err != nil || uid != 42 {
			t.Fatalf("uid=%d err=%v", uid, err)
		}
	})

	t.Run("verified google auto link", func(t *testing.T) {
		wp := wpauth.NewMock()
		id := wp.Add("alice@example.com", "pw", "Alice", true)
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub2", Email: "alice@example.com", EmailVerified: true})
		if err != nil {
			t.Fatal(err)
		}
		if uid != int64(id) {
			t.Fatalf("uid=%d want %d", uid, id)
		}
		saved, ok, _ := ids.Find(ctx, "google", "sub2")
		if !ok || saved != int64(id) {
			t.Fatalf("not saved")
		}
	})

	t.Run("untrusted provider", func(t *testing.T) {
		wp := wpauth.NewMock()
		wp.Add("alice@example.com", "pw", "Alice", true)
		l := New(NewMemoryIdentities(), wp, trusted)
		_, err := l.Resolve(ctx, "line", authprov.Identity{Subject: "sub3", Email: "alice@example.com", EmailVerified: true})
		if !errors.Is(err, ErrNeedsPassword) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("admin auto link disallowed", func(t *testing.T) {
		wp := wpauth.NewMock()
		wp.Add("admin@example.com", "pw", "Admin", false)
		l := New(NewMemoryIdentities(), wp, trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub4", Email: "admin@example.com", EmailVerified: true})
		if !errors.Is(err, ErrNeedsPassword) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("new user registered", func(t *testing.T) {
		wp := wpauth.NewMock()
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		uid, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub5", Email: "new@example.com", EmailVerified: true})
		if err != nil {
			t.Fatal(err)
		}
		if uid == 0 {
			t.Fatal("zero uid")
		}
		saved, ok, _ := ids.Find(ctx, "google", "sub5")
		if !ok || saved != uid {
			t.Fatalf("not saved")
		}
	})

	t.Run("second login reuses", func(t *testing.T) {
		wp := wpauth.NewMock()
		ids := NewMemoryIdentities()
		l := New(ids, wp, trusted)
		id1 := authprov.Identity{Subject: "sub6", Email: "reuse@example.com", EmailVerified: true}
		uid1, err := l.Resolve(ctx, "google", id1)
		if err != nil {
			t.Fatal(err)
		}
		uid2, err := l.Resolve(ctx, "google", id1)
		if err != nil {
			t.Fatal(err)
		}
		if uid1 != uid2 {
			t.Fatalf("%d != %d", uid1, uid2)
		}
	})

	t.Run("no email", func(t *testing.T) {
		l := New(NewMemoryIdentities(), wpauth.NewMock(), trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub7", EmailVerified: true})
		if !errors.Is(err, ErrNoEmail) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("unverified", func(t *testing.T) {
		l := New(NewMemoryIdentities(), wpauth.NewMock(), trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub8", Email: "x@y.com", EmailVerified: false})
		if !errors.Is(err, ErrUnverifiedEmail) {
			t.Fatalf("err=%v", err)
		}
	})

	t.Run("unavailable", func(t *testing.T) {
		l := New(NewMemoryIdentities(), unavailableClient{wpauth.NewMock()}, trusted)
		_, err := l.Resolve(ctx, "google", authprov.Identity{Subject: "sub9", Email: "x@y.com", EmailVerified: true})
		if !errors.Is(err, ErrUnavailable) {
			t.Fatalf("err=%v", err)
		}
	})
}

func TestResolveAutoLinkProviderUserConflictRegression(t *testing.T) {
	ctx := context.Background()
	wp := wpauth.NewMock()
	customerID := wp.Add("line-conflict@example.com", "pw", "Line Conflict", true)
	ids := NewMemoryIdentities()
	if err := ids.Save(ctx, "line", "line-existing-subject", int64(customerID)); err != nil {
		t.Fatal(err)
	}
	l := New(ids, wp, map[string]bool{"line": true})

	uid, err := l.Resolve(ctx, "line", authprov.Identity{
		Subject:       "line-second-subject",
		Email:         "line-conflict@example.com",
		EmailVerified: true,
	})
	if !errors.Is(err, ErrNeedsPassword) {
		t.Fatalf("uid=%d err=%v want %v", uid, err, ErrNeedsPassword)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-second-subject"); ok {
		t.Fatal("second subject was saved after conflict")
	}
	saved, ok, err := ids.Find(ctx, "line", "line-existing-subject")
	if err != nil {
		t.Fatal(err)
	}
	if !ok || saved != int64(customerID) {
		t.Fatalf("existing identity = (%d, %v), want (%d, true)", saved, ok, customerID)
	}
}

func TestMemoryIdentitiesProviderUserConflictRegression(t *testing.T) {
	ctx := context.Background()
	ids := NewMemoryIdentities()
	const wpUserID int64 = 2001
	const otherUserID int64 = 2002

	if err := ids.Save(ctx, "line", "line-a", wpUserID); err != nil {
		t.Fatal(err)
	}
	if err := ids.Save(ctx, "line", "line-b", wpUserID); !errors.Is(err, ErrIdentityConflict) {
		t.Fatalf("Save error = %v, want %v", err, ErrIdentityConflict)
	}
	if err := ids.SaveUnproven(ctx, "line", "line-c", wpUserID); !errors.Is(err, ErrIdentityConflict) {
		t.Fatalf("SaveUnproven error = %v, want %v", err, ErrIdentityConflict)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-b"); ok {
		t.Fatal("conflicting Save stored a second subject")
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-c"); ok {
		t.Fatal("conflicting SaveUnproven stored a second subject")
	}
	if err := ids.SaveUnproven(ctx, "line", "line-a", wpUserID); err != nil {
		t.Fatalf("SaveUnproven same subject: %v", err)
	}
	if err := ids.Save(ctx, "line", "line-a", otherUserID); !errors.Is(err, ErrIdentityConflict) {
		t.Fatalf("Save other user error = %v, want %v", err, ErrIdentityConflict)
	}
	if err := ids.SaveUnproven(ctx, "line", "line-a", otherUserID); !errors.Is(err, ErrIdentityConflict) {
		t.Fatalf("SaveUnproven other user error = %v, want %v", err, ErrIdentityConflict)
	}
	if err := ids.Save(ctx, "google", "line-b", wpUserID); err != nil {
		t.Fatalf("Save same subject with another provider: %v", err)
	}
	has, err := ids.HasUnproven(ctx, wpUserID)
	if err != nil {
		t.Fatal(err)
	}
	if has {
		t.Fatal("SaveUnproven on a proven identity made it unproven")
	}
}

func TestMemoryIdentitiesReplaceForUserRegression(t *testing.T) {
	ctx := context.Background()
	ids := NewMemoryIdentities()
	const wpUserID int64 = 2101
	const otherUserID int64 = 2102

	if err := ids.Save(ctx, "line", "line-old", wpUserID); err != nil {
		t.Fatal(err)
	}
	if err := ids.Save(ctx, "google", "google-subject", wpUserID); err != nil {
		t.Fatal(err)
	}
	if err := ids.Save(ctx, "line", "line-other-user", otherUserID); err != nil {
		t.Fatal(err)
	}

	if err := ids.ReplaceForUser(ctx, "line", "line-new", wpUserID); err != nil {
		t.Fatalf("ReplaceForUser: %v", err)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-old"); ok {
		t.Fatal("old provider identity still exists")
	}
	if got, ok, _ := ids.Find(ctx, "line", "line-new"); !ok || got != wpUserID {
		t.Fatalf("new identity = (%d, %v), want (%d, true)", got, ok, wpUserID)
	}
	if got, ok, _ := ids.Find(ctx, "google", "google-subject"); !ok || got != wpUserID {
		t.Fatalf("other provider identity = (%d, %v), want (%d, true)", got, ok, wpUserID)
	}
	has, err := ids.HasUnproven(ctx, wpUserID)
	if err != nil {
		t.Fatal(err)
	}
	if has {
		t.Fatal("replacement identity is unproven")
	}

	if err := ids.ReplaceForUser(ctx, "line", "line-other-user", wpUserID); !errors.Is(err, ErrIdentityConflict) {
		t.Fatalf("ReplaceForUser with another user's subject error = %v, want %v", err, ErrIdentityConflict)
	}
	if got, ok, _ := ids.Find(ctx, "line", "line-new"); !ok || got != wpUserID {
		t.Fatalf("failed replacement removed current identity: (%d, %v)", got, ok)
	}
	if got, ok, _ := ids.Find(ctx, "line", "line-other-user"); !ok || got != otherUserID {
		t.Fatalf("other user's identity = (%d, %v), want (%d, true)", got, ok, otherUserID)
	}
}

func TestResolveRegisterOAuthEmailVerified(t *testing.T) {
	ctx := context.Background()

	tests := []struct {
		name            string
		provider        string
		identity        authprov.Identity
		trusted         map[string]bool
		signupProviders []string
		want            bool
	}{
		{
			name:     "trusted verified google signup",
			provider: "google",
			identity: authprov.Identity{
				Subject:       "google-oauth-verified",
				Email:         "google-oauth-verified@example.com",
				EmailVerified: true,
			},
			trusted: map[string]bool{"google": true},
			want:    true,
		},
		{
			name:     "unverified line signup",
			provider: "line",
			identity: authprov.Identity{
				Subject:       "line-oauth-unverified",
				Email:         "line-oauth-unverified@example.com",
				EmailVerified: false,
			},
			trusted:         map[string]bool{"google": true},
			signupProviders: []string{"line"},
			want:            false,
		},
	}

	for _, tt := range tests {
		tt := tt
		t.Run(tt.name, func(t *testing.T) {
			wp := &oauthEmailVerifiedRecorder{Mock: wpauth.NewMock()}
			l := New(NewMemoryIdentities(), wp, tt.trusted).WithUnverifiedSignup(tt.signupProviders...)

			uid, err := l.Resolve(ctx, tt.provider, tt.identity)
			if err != nil {
				t.Fatal(err)
			}
			if uid == 0 {
				t.Fatal("zero uid")
			}
			if len(wp.emailVerified) != 1 {
				t.Fatalf("RegisterOAuth calls=%d want 1", len(wp.emailVerified))
			}
			if wp.emailVerified[0] != tt.want {
				t.Fatalf("emailVerified=%v want %v", wp.emailVerified[0], tt.want)
			}
		})
	}
}

func TestResolveUnverifiedSignup(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}

	tests := []struct {
		name            string
		provider        string
		identity        authprov.Identity
		signupProviders []string
		seed            func(*wpauth.Mock, Identities)
		wantErr         error
		wantSaved       bool
	}{
		{
			name:            "line new email signs up and saves identity",
			provider:        "line",
			identity:        authprov.Identity{Subject: "line-new", Email: "line-new@example.com", EmailVerified: false},
			signupProviders: []string{"line", "facebook"},
			wantSaved:       true,
		},
		{
			name:            "line existing customer needs password",
			provider:        "line",
			identity:        authprov.Identity{Subject: "line-existing", Email: "existing@example.com", EmailVerified: false},
			signupProviders: []string{"line", "facebook"},
			seed: func(wp *wpauth.Mock, _ Identities) {
				wp.Add("existing@example.com", "pw", "Existing", true)
			},
			wantErr: ErrNeedsPassword,
		},
		{
			name:            "line without email",
			provider:        "line",
			identity:        authprov.Identity{Subject: "line-no-email", EmailVerified: false},
			signupProviders: []string{"line", "facebook"},
			wantErr:         ErrNoEmail,
		},
		{
			name:            "provider not allowed unverified signup",
			provider:        "facebook",
			identity:        authprov.Identity{Subject: "fb-new", Email: "fb-new@example.com", EmailVerified: false},
			signupProviders: []string{"line"},
			wantErr:         ErrUnverifiedEmail,
		},
	}

	for _, tt := range tests {
		t.Run(tt.name, func(t *testing.T) {
			wp := wpauth.NewMock()
			ids := NewMemoryIdentities()
			if tt.seed != nil {
				tt.seed(wp, ids)
			}
			l := New(ids, wp, trusted).WithUnverifiedSignup(tt.signupProviders...)
			uid, err := l.Resolve(ctx, tt.provider, tt.identity)
			if tt.wantErr != nil {
				if !errors.Is(err, tt.wantErr) {
					t.Fatalf("err=%v want %v", err, tt.wantErr)
				}
				return
			}
			if err != nil {
				t.Fatal(err)
			}
			if uid == 0 {
				t.Fatal("zero uid")
			}
			if tt.wantSaved {
				saved, ok, err := ids.Find(ctx, tt.provider, tt.identity.Subject)
				if err != nil {
					t.Fatal(err)
				}
				if !ok || saved != uid {
					t.Fatalf("saved=%d ok=%v uid=%d", saved, ok, uid)
				}
			}
		})
	}
}

func TestResolveUnverifiedSignupStoresUnprovenIdentity(t *testing.T) {
	ctx := context.Background()
	wp := wpauth.NewMock()
	ids := NewMemoryIdentities()
	l := New(ids, wp, map[string]bool{"google": true}).WithUnverifiedSignup("line", "facebook")

	uid, err := l.Resolve(ctx, "line", authprov.Identity{
		Subject:       "line-unproven",
		Email:         "line-unproven@example.com",
		EmailVerified: false,
	})
	if err != nil {
		t.Fatal(err)
	}
	n, err := ids.RevokeUnproven(ctx, uid)
	if err != nil {
		t.Fatal(err)
	}
	if n != 1 {
		t.Fatalf("revoked=%d want 1", n)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-unproven"); ok {
		t.Fatal("unproven identity still present")
	}
}

func TestResolveVerifiedAutoLinkRevokesUnprovenIdentity(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}
	wp := wpauth.NewMock()
	customerID := wp.Add("customer@example.com", "pw", "Customer", true)
	ids := NewMemoryIdentities()
	if err := ids.SaveUnproven(ctx, "line", "line-attacker", int64(customerID)); err != nil {
		t.Fatal(err)
	}

	hookCalls := 0
	var hookUID int64
	l := New(ids, wp, trusted).WithUnverifiedSignup("line", "facebook").
		WithOnRevoke(func(_ context.Context, uid int64) error {
			hookCalls++
			hookUID = uid
			return nil
		})

	uid, err := l.Resolve(ctx, "google", authprov.Identity{
		Subject:       "google-new",
		Email:         "customer@example.com",
		EmailVerified: true,
	})
	if err != nil {
		t.Fatal(err)
	}
	if uid != int64(customerID) {
		t.Fatalf("uid=%d want %d", uid, customerID)
	}
	if hookCalls != 1 {
		t.Fatalf("hook calls=%d want 1", hookCalls)
	}
	if hookUID != int64(customerID) {
		t.Fatalf("hook uid=%d want %d", hookUID, customerID)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-attacker"); ok {
		t.Fatal("unproven LINE identity still present")
	}
	saved, ok, err := ids.Find(ctx, "google", "google-new")
	if err != nil {
		t.Fatal(err)
	}
	if !ok || saved != int64(customerID) {
		t.Fatalf("saved=%d ok=%v", saved, ok)
	}
	n, err := ids.RevokeUnproven(ctx, int64(customerID))
	if err != nil {
		t.Fatal(err)
	}
	if n != 0 {
		t.Fatalf("revoked=%d want 0", n)
	}
}

func TestLinkWithPasswordRevokesUnproven(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}

	t.Run("correct password revokes unproven identities and calls hook", func(t *testing.T) {
		wp := wpauth.NewMock()
		customerID := wp.Add("customer@example.com", "pw", "Customer", true)
		ids := NewMemoryIdentities()
		if err := ids.SaveUnproven(ctx, "line", "line-attacker", int64(customerID)); err != nil {
			t.Fatal(err)
		}

		hookCalls := 0
		var hookUID int64
		l := New(ids, wp, trusted).WithOnRevoke(func(_ context.Context, uid int64) error {
			hookCalls++
			hookUID = uid
			return nil
		})

		uid, err := l.LinkWithPassword(ctx, "line", authprov.Identity{
			Subject: "line-owner",
			Email:   "customer@example.com",
		}, "pw")
		if err != nil {
			t.Fatal(err)
		}
		if uid != int64(customerID) {
			t.Fatalf("uid=%d want %d", uid, customerID)
		}
		if hookCalls != 1 {
			t.Fatalf("hook calls=%d want 1", hookCalls)
		}
		if hookUID != int64(customerID) {
			t.Fatalf("hook uid=%d want %d", hookUID, customerID)
		}
		if _, ok, _ := ids.Find(ctx, "line", "line-attacker"); ok {
			t.Fatal("unproven identity was revoked")
		}
		saved, ok, err := ids.Find(ctx, "line", "line-owner")
		if err != nil {
			t.Fatal(err)
		}
		if !ok || saved != int64(customerID) {
			t.Fatalf("saved=%d ok=%v", saved, ok)
		}
		n, err := ids.RevokeUnproven(ctx, int64(customerID))
		if err != nil {
			t.Fatal(err)
		}
		if n != 0 {
			t.Fatalf("revoked=%d want 0", n)
		}
	})

	t.Run("wrong password revokes nothing", func(t *testing.T) {
		wp := wpauth.NewMock()
		customerID := wp.Add("customer@example.com", "pw", "Customer", true)
		ids := NewMemoryIdentities()
		if err := ids.SaveUnproven(ctx, "line", "line-attacker", int64(customerID)); err != nil {
			t.Fatal(err)
		}

		hookCalls := 0
		l := New(ids, wp, trusted).WithOnRevoke(func(_ context.Context, _ int64) error {
			hookCalls++
			return nil
		})

		_, err := l.LinkWithPassword(ctx, "line", authprov.Identity{
			Subject: "line-owner",
			Email:   "customer@example.com",
		}, "bad")
		if !errors.Is(err, ErrBadPassword) {
			t.Fatalf("err=%v want %v", err, ErrBadPassword)
		}
		if hookCalls != 0 {
			t.Fatalf("hook calls=%d want 0", hookCalls)
		}
		if _, ok, _ := ids.Find(ctx, "line", "line-attacker"); !ok {
			t.Fatal("unproven identity was revoked")
		}
		n, err := ids.RevokeUnproven(ctx, int64(customerID))
		if err != nil {
			t.Fatal(err)
		}
		if n != 1 {
			t.Fatalf("revoked=%d want 1", n)
		}
	})
}

func TestLinkWithPasswordReplaceForUserRegression(t *testing.T) {
	ctx := context.Background()
	wp := wpauth.NewMock()
	customerID := wp.Add("replace-provider@example.com", "pw", "Replace Provider", true)
	ids := NewMemoryIdentities()
	if err := ids.Save(ctx, "line", "line-old-login", int64(customerID)); err != nil {
		t.Fatal(err)
	}
	l := New(ids, wp, map[string]bool{"line": true})

	uid, err := l.LinkWithPassword(ctx, "line", authprov.Identity{
		Subject: "line-new-login",
		Email:   "replace-provider@example.com",
	}, "pw")
	if err != nil {
		t.Fatal(err)
	}
	if uid != int64(customerID) {
		t.Fatalf("uid=%d want %d", uid, customerID)
	}
	if _, ok, _ := ids.Find(ctx, "line", "line-old-login"); ok {
		t.Fatal("old provider identity still exists")
	}
	saved, ok, err := ids.Find(ctx, "line", "line-new-login")
	if err != nil {
		t.Fatal(err)
	}
	if !ok || saved != int64(customerID) {
		t.Fatalf("saved=%d ok=%v want %d", saved, ok, customerID)
	}
}

func TestProveOwnership(t *testing.T) {
	ctx := context.Background()
	trusted := map[string]bool{"google": true, "mock": true}

	t.Run("no unproven identities does not call hook", func(t *testing.T) {
		ids := NewMemoryIdentities()
		hookCalls := 0
		l := New(ids, wpauth.NewMock(), trusted).WithOnRevoke(func(_ context.Context, _ int64) error {
			hookCalls++
			return nil
		})
		if err := l.ProveOwnership(ctx, 42); err != nil {
			t.Fatal(err)
		}
		if hookCalls != 0 {
			t.Fatalf("hook calls=%d want 0", hookCalls)
		}
	})

	t.Run("verified identities are never revoked", func(t *testing.T) {
		ids := NewMemoryIdentities()
		if err := ids.Save(ctx, "google", "google-sub", 42); err != nil {
			t.Fatal(err)
		}
		hookCalls := 0
		l := New(ids, wpauth.NewMock(), trusted).WithOnRevoke(func(_ context.Context, _ int64) error {
			hookCalls++
			return nil
		})
		if err := l.ProveOwnership(ctx, 42); err != nil {
			t.Fatal(err)
		}
		if hookCalls != 0 {
			t.Fatalf("hook calls=%d want 0", hookCalls)
		}
		if _, ok, _ := ids.Find(ctx, "google", "google-sub"); !ok {
			t.Fatal("verified identity was revoked")
		}
		n, err := ids.RevokeUnproven(ctx, 42)
		if err != nil {
			t.Fatal(err)
		}
		if n != 0 {
			t.Fatalf("revoked=%d want 0", n)
		}
	})
}

type oauthEmailVerifiedRecorder struct {
	*wpauth.Mock
	emailVerified []bool
}

func (r *oauthEmailVerifiedRecorder) RegisterOAuth(ctx context.Context, email, password string, emailVerified bool) (wpauth.User, error) {
	r.emailVerified = append(r.emailVerified, emailVerified)
	return r.Mock.Register(ctx, email, password)
}

type unavailableClient struct {
	wpauth.Client
}

func (unavailableClient) Lookup(ctx context.Context, email string) (wpauth.Lookup, error) {
	return wpauth.Lookup{}, wpauth.ErrUnavailable
}
