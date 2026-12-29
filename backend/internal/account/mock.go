package account

import (
	"context"
	"errors"
	"net/mail"
	"regexp"
	"strconv"
	"strings"
	"sync"
)

type mockUser struct {
	orders          []OrderSummary
	orderDetail     map[int64]OrderDetail
	addresses       Addresses
	profile         Profile
	password        string
	couponItems     []MemberCoupon
	newUserClaimed  bool
	birthdayClaimed bool
	nextCouponID    int
}

type Mock struct {
	mu          sync.Mutex
	users       map[int64]*mockUser
	emailOwners map[string]map[int64]struct{}
}

func NewMock() *Mock {
	return &Mock{
		users:       make(map[int64]*mockUser),
		emailOwners: make(map[string]map[int64]struct{}),
	}
}

var postcodeRE = regexp.MustCompile(`^\d{5}$`)

func validEmail(email string) bool {
	if email == "" {
		return false
	}
	_, err := mail.ParseAddress(email)
	return err == nil
}

func (m *Mock) seed(uid int64) *mockUser {
	m.mu.Lock()
	defer m.mu.Unlock()
	if u, ok := m.users[uid]; ok {
		return u
	}

	orderID := int64(210545)
	if uid != 1 {
		orderID = 300000 + uid
	}
	order := OrderSummary{
		ID:          int(orderID),
		Number:      strconv.FormatInt(orderID, 10),
		Date:        "2026-12-11T10:00:00+07:00",
		Status:      "pending",
		StatusLabel: "รอแจ้งชำระเงิน",
		ItemCount:   5,
		TotalMinor:  339100,
		Currency:    "THB",
	}
	line1 := OrderLine{Name: "สินค้า 1", Quantity: 2, TotalMinor: 120000, Image: nil}
	line2 := OrderLine{Name: "สินค้า 2", Quantity: 3, TotalMinor: 219100, Image: nil}
	detail := OrderDetail{
		OrderSummary: order,
		Lines:        []OrderLine{line1, line2},
		Billing: Address{
			FirstName: "Ariyavas",
			LastName:  "Praipong",
			Address1:  "426/9",
			Address2:  "บึงพระ",
			City:      "พิษณุโลก",
			State:     "กรุงเทพมหานคร",
			Postcode:  "65000",
			Phone:     "+66992439788",
			Email:     "ariyavasp@mindedge.co.th",
		},
		Shipping: Address{
			FirstName: "Ariyavas",
			LastName:  "Praipong",
			Address1:  "426/9",
			Address2:  "บึงพระ",
			City:      "เมืองพิษณุโลก",
			State:     "พิษณุโลก",
			Postcode:  "65000",
			Phone:     "",
			Email:     "",
		},
		PaymentMethodTitle: "โอนเงิน",
	}

	u := &mockUser{
		orders:      []OrderSummary{order},
		orderDetail: map[int64]OrderDetail{orderID: detail},
		addresses: Addresses{
			Billing:  detail.Billing,
			Shipping: detail.Shipping,
		},
		profile: Profile{
			FirstName:   "Ariyavas",
			LastName:    "Praipong",
			DisplayName: "mock user",
			Email:       "ariyavasp@mindedge.co.th",
			BirthDate:   nil,
		},
		password:     "password",
		nextCouponID: 1,
	}
	m.users[uid] = u
	key := strings.ToLower(strings.TrimSpace(u.profile.Email))
	owners := m.emailOwners[key]
	if owners == nil {
		owners = make(map[int64]struct{})
		m.emailOwners[key] = owners
	}
	owners[uid] = struct{}{}
	return u
}

func (m *Mock) Orders(_ context.Context, uid int64, page, perPage int) (OrderList, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()

	total := len(u.orders)
	totalPages := 1
	if perPage > 0 {
		totalPages = (total + perPage - 1) / perPage
	}
	if page < 1 {
		page = 1
	}
	if perPage < 1 {
		perPage = 10
	}
	start := (page - 1) * perPage
	if start >= total {
		return OrderList{Items: []OrderSummary{}, Total: total, TotalPages: totalPages}, nil
	}
	end := start + perPage
	if end > total {
		end = total
	}
	items := make([]OrderSummary, end-start)
	copy(items, u.orders[start:end])
	return OrderList{Items: items, Total: total, TotalPages: totalPages}, nil
}

func (m *Mock) Order(_ context.Context, uid, orderID int64) (OrderDetail, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()
	detail, ok := u.orderDetail[orderID]
	if !ok {
		return OrderDetail{}, ErrNotFound
	}
	return detail, nil
}

func (m *Mock) Addresses(_ context.Context, uid int64) (Addresses, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()
	return u.addresses, nil
}

func validateAddress(kind string, a Address) error {
	if a.FirstName == "" {
		return InvalidError{Field: "first_name"}
	}
	if a.LastName == "" {
		return InvalidError{Field: "last_name"}
	}
	if a.Address1 == "" {
		return InvalidError{Field: "address_1"}
	}
	if a.City == "" {
		return InvalidError{Field: "city"}
	}
	if a.State == "" {
		return InvalidError{Field: "state"}
	}
	if !postcodeRE.MatchString(a.Postcode) {
		return InvalidError{Field: "postcode"}
	}
	if kind == "billing" {
		if a.Phone == "" {
			return InvalidError{Field: "phone"}
		}
		if !validEmail(a.Email) {
			return InvalidError{Field: "email"}
		}
	}
	return nil
}

func (m *Mock) SaveAddress(_ context.Context, uid int64, kind string, a Address) (Addresses, error) {
	if kind != "billing" && kind != "shipping" {
		return Addresses{}, ErrNotFound
	}
	if err := validateAddress(kind, a); err != nil {
		return Addresses{}, err
	}
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()
	if kind == "billing" {
		u.addresses.Billing = a
	} else {
		u.addresses.Shipping = a
	}
	return u.addresses, nil
}

func (m *Mock) Profile(_ context.Context, uid int64) (Profile, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()
	return u.profile, nil
}

func (m *Mock) SaveProfile(_ context.Context, uid int64, in ProfileUpdate) (Profile, error) {
	if in.FirstName == "" {
		return Profile{}, InvalidError{Field: "first_name"}
	}
	if in.LastName == "" {
		return Profile{}, InvalidError{Field: "last_name"}
	}
	if in.DisplayName == "" {
		return Profile{}, InvalidError{Field: "display_name"}
	}
	if !validEmail(in.Email) {
		return Profile{}, InvalidError{Field: "email"}
	}
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()

	if in.NewPassword != nil && *in.NewPassword != "" {
		if in.CurrentPassword == nil || *in.CurrentPassword != u.password {
			return Profile{}, ErrWrongPassword
		}
	}
	key := strings.ToLower(strings.TrimSpace(in.Email))
	if owners := m.emailOwners[key]; owners != nil {
		for owner := range owners {
			if owner != uid {
				return Profile{}, ErrEmailTaken
			}
		}
	}
	oldKey := strings.ToLower(strings.TrimSpace(u.profile.Email))
	if owners := m.emailOwners[oldKey]; owners != nil {
		delete(owners, uid)
		if len(owners) == 0 {
			delete(m.emailOwners, oldKey)
		}
	}
	owners := m.emailOwners[key]
	if owners == nil {
		owners = make(map[int64]struct{})
		m.emailOwners[key] = owners
	}
	owners[uid] = struct{}{}
	u.profile.FirstName = in.FirstName
	u.profile.LastName = in.LastName
	u.profile.DisplayName = in.DisplayName
	u.profile.Email = in.Email
	if in.BirthDate != nil && *in.BirthDate != "" {
		v := *in.BirthDate
		u.profile.BirthDate = &v
	} else {
		u.profile.BirthDate = nil
	}
	if in.NewPassword != nil && *in.NewPassword != "" {
		u.password = *in.NewPassword
	}
	return u.profile, nil
}

func mockCoupons(u *mockUser, claimed *bool) MemberCoupons {
	newUserStatus := "claimable"
	if u.newUserClaimed {
		newUserStatus = "claimed"
	}
	birthdayStatus := "claimable"
	if u.birthdayClaimed {
		birthdayStatus = "claimed"
	}
	items := make([]MemberCoupon, len(u.couponItems))
	copy(items, u.couponItems)
	return MemberCoupons{
		Items: items,
		NewUser: CouponOffer{
			Status:   newUserStatus,
			Reason:   "",
			Amount:   50,
			MinSpend: 1000,
		},
		Birthday: CouponOffer{
			Status:   birthdayStatus,
			Reason:   "",
			Amount:   300,
			MinSpend: 3000,
			Month:    3,
		},
		Claimed: claimed,
	}
}

func (m *Mock) Coupons(_ context.Context, uid int64) (MemberCoupons, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()
	return mockCoupons(u, nil), nil
}

func (m *Mock) ClaimCoupon(_ context.Context, uid int64, kind string) (MemberCoupons, error) {
	u := m.seed(uid)
	m.mu.Lock()
	defer m.mu.Unlock()

	switch kind {
	case "newuser":
		if !u.newUserClaimed {
			u.newUserClaimed = true
			u.couponItems = append(u.couponItems, MemberCoupon{
				ID:           u.nextCouponID,
				Code:         "NEWUSER",
				Name:         "New user coupon",
				DiscountType: "fixed_cart",
				Amount:       50,
				MinSpend:     1000,
			})
			u.nextCouponID++
		}
	case "birthday":
		if !u.birthdayClaimed {
			u.birthdayClaimed = true
			u.couponItems = append(u.couponItems, MemberCoupon{
				ID:           u.nextCouponID,
				Code:         "BIRTHDAY",
				Name:         "Birthday coupon",
				DiscountType: "fixed_cart",
				Amount:       300,
				MinSpend:     3000,
			})
			u.nextCouponID++
		}
	default:
		return MemberCoupons{}, InvalidError{Field: "type"}
	}

	claimed := true
	return mockCoupons(u, &claimed), nil
}

var _ Client = (*Mock)(nil)

// ensure errors import used
var _ = errors.Is
var _ = strconv.Itoa
