package mock

import (
	"encoding/json"
	"net/http"
)

func (s *mockShop) servePosts(w http.ResponseWriter, r *http.Request) {
	posts := []map[string]interface{}{
		{
			"id":   1,
			"slug": "thai-post-1",
			"date": "2024-01-01T00:00:00",
			"title": map[string]string{
				"rendered": "สวัสดีชาวโลก",
			},
			"excerpt": map[string]string{
				"rendered": "นี่คือบทคัดย่อตัวอย่าง",
			},
			"content": map[string]string{
				"rendered": "นี่คือเนื้อหาตัวอย่างภาษาไทย",
			},
			"_embedded": map[string]interface{}{
				"wp:featuredmedia": []interface{}{},
			},
		},
		{
			"id":   2,
			"slug": "thai-post-2",
			"date": "2024-01-02T00:00:00",
			"title": map[string]string{
				"rendered": "บทความตัวอย่างที่สอง",
			},
			"excerpt": map[string]string{
				"rendered": "บทคัดย่อของบทความตัวอย่างที่สอง",
			},
			"content": map[string]string{
				"rendered": "เนื้อหาของบทความตัวอย่างที่สอง",
			},
			"_embedded": map[string]interface{}{
				"wp:featuredmedia": []interface{}{},
			},
		},
	}

	if slug := r.URL.Query().Get("slug"); slug != "" {
		filtered := make([]map[string]interface{}, 0)
		for _, post := range posts {
			if post["slug"] == slug {
				filtered = append(filtered, post)
			}
		}
		posts = filtered
	}

	total, _ := json.Marshal(len(posts))
	w.Header().Set("X-WP-Total", string(total))
	w.Header().Set("X-WP-TotalPages", "1")
	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(posts)
}
