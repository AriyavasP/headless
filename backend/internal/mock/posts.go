package mock

import (
	"encoding/json"
	"net/http"
)

func (s *mockShop) servePosts(w http.ResponseWriter, r *http.Request) {
	posts := []map[string]interface{}{
		{
			"id":   1,
			"slug": "trylagina-12x-age-defying-collagen-serum",
			"date": "2024-03-12T10:00:00",
			"title": map[string]string{
				"rendered": "เผยผิวอ่อนเยาว์ ไร้ริ้วรอยกับ Trylagina 12X Age-Defying Collagen Serum",
			},
			"excerpt": map[string]string{
				"rendered": "<p>Trylagina 12X Age-Defying Collagen Serum เซรั่มคอลลาเจนสูตรเข้มข้น ช่วยบำรุงผิวให้ชุ่มชื้น กระชับ และดูอ่อนเยาว์</p>",
			},
			"content": map[string]string{
				"rendered": "<p>Trylagina 12X Age-Defying Collagen Serum คือเซรั่มคอลลาเจนสูตรเข้มข้นที่ออกแบบมาเพื่อการบำรุงผิวในทุกวัน เนื้อสัมผัสเบาสบาย ช่วยให้ผิวดูกระจ่างใสและชุ่มชื้นขึ้น</p><h2>จุดเด่นของเซรั่ม</h2><p>สูตรเข้มข้นช่วยเติมความชุ่มชื้นให้ผิว รู้สึกกระชับขึ้น และผิวดูละเอียดนุ่มนวล เหมาะสำหรับการดูแลผิวประจำวัน</p><h2>วิธีใช้ตอนเช้าและตอนเย็น</h2><p>ตอนเช้า ใช้หลังล้างหน้าและก่อนทาครีมกันแดด โดยทาเซรั่มให้ทั่วใบหน้าและลำคอ ตอนเย็น ใช้เป็นขั้นตอนแรกหลังล้างหน้า แล้วตามด้วยมอยส์เจอร์ไรเซอร์</p><h2>เหมาะกับใคร</h2><p>เหมาะสำหรับผู้ที่ต้องการดูแลผิวให้ชุ่มชื้นและดูอ่อนเยาว์ โดยเฉพาะผิวที่รู้สึกแห้งหรือขาดความยืดหยุ่น สามารถใช้ร่วมกับ routine การดูแลผิวปกติได้</p>",
			},
			"_embedded": map[string]interface{}{
				"wp:featuredmedia": []interface{}{
					map[string]interface{}{
						"source_url": "/home/article-1.jpg",
						"alt_text":   "เซรั่มคอลลาเจน Trylagina 12X",
					},
				},
			},
		},
		{
			"id":   2,
			"slug": "facial-massage",
			"date": "2024-02-20T09:30:00",
			"title": map[string]string{
				"rendered": "นวดหน้า เลือกใช้ครีมแบบไหนดี?",
			},
			"excerpt": map[string]string{
				"rendered": "<p>ทำความรู้จักประโยชน์ของการนวดหน้า และวิธีเลือกครีมบำรุงให้เหมาะกับผิวเพื่อการดูแลที่สบายผิว</p>",
			},
			"content": map[string]string{
				"rendered": "<p>การนวดหน้าเป็นขั้นตอนการดูแลผิวที่ช่วยให้รู้สึกผ่อนคลาย และทำให้ผิวดูสดชื่นขึ้นเมื่อทำอย่างอ่อนโยนเป็นประจำ</p><h2>ประโยชน์ของการนวดหน้า</h2><p>ช่วยให้ผ่อนคลาย กระตุ้นความรู้สึกสดชื่น และช่วยให้ครีมบำรุงกระจายทั่วใบหน้าได้สม่ำเสมอขึ้น</p><h2>เลือกเนื้อครีมแบบไหนดี</h2><p>ผิวแห้งควรเลือกเนื้อครีมที่เข้มข้นกว่า ส่วนผิวมันหรือผิวมันผสมควรเลือกเนื้อเจลหรือโลชั่นเบาสบาย และควรเลือกสูตรที่เหมาะกับสภาพผิวของตนเอง</p><h2>ขั้นตอนการนวดหน้า</h2><p>เริ่มจากล้างหน้าให้สะอาด ทาครีมให้ทั่วใบหน้า จากนั้นนวดเบาๆ เป็นวงกลมจากกลางใบหน้าไปด้านนอก หลีกเลี่ยงบริเวณรอบดวงตาและใช้แรงกดที่พอดี</p><p>ทำสัปดาห์ละ 2 ถึง 3 ครั้ง หากรู้สึกไม่สบายผิวควรหยุดใช้และปรึกษาผู้เชี่ยวชาญ</p>",
			},
			"_embedded": map[string]interface{}{
				"wp:featuredmedia": []interface{}{
					map[string]interface{}{
						"source_url": "/home/article-2.jpg",
						"alt_text":   "นวดหน้าด้วยครีมบำรุง",
					},
				},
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
