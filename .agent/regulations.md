# Regulations this project must follow
jurisdiction: Thailand
checked: 2026-12-01
next-check: 2027-03-01
plugin-version: 2.7.0

Applies because the storefront stores personal data (accounts, delivery addresses, order history) and sends
marketing (newsletter). Invoices and receipts are issued by the WooCommerce invoice generator plugin, outside
this repo, so VAT/e-Tax rows are not tracked here.

**Source read (2026-12-01):** Personal Data Protection Act B.E. 2562 (2019), the *unofficial English translation*
published by the PDPC at https://www.pdpc.or.th/wp-content/uploads/2023/12/2_Personal-Data-Protection-Act-2019.pdf
(Act page https://www.pdpc.or.th/en/23134/). The Thai text in the Royal Gazette is authoritative; ratchakitcha.soc.go.th
refused an automated read (HTTP 403). The PDPC notifications listed below are Thai PDFs whose text could not be
extracted (broken font encoding), so their details remain unread.

**Status values:** `read` = taken from the Act text above, waiting for the owner's confirmation · `confirmed` = the
owner has seen the source · `unverified` = not read; an agent that needs it returns NEEDS-PM.

| topic | rule as it applies here | value | effective from | announced change | source (official URL) | status |
|---|---|---|---|---|---|---|
| Lawful basis (s.24) | Order, delivery and account data needed to fulfil a purchase may be processed without consent as "necessary for the performance of a contract" (s.24(3)); anything beyond that needs consent or another s.24 basis | — | Act published 27 May 2019; date substantive chapters took effect not verified here | none seen | PDPA s.24, URL above | read |
| Consent (s.19) | Consent requested in writing or electronically, clearly separate from other terms, stating the purpose, in plain language; must not be a condition of the purchase for data the purchase does not need; withdrawal must be as easy as giving it; consent not given this way has no effect | — | as above | consent guideline (posted 7 Sep 2565) not read | PDPA s.19; https://www.pdpc.or.th/1356/ | read |
| Marketing messages (s.32(2), s.19) | Newsletter / promotional email needs consent obtained per s.19 (separate opt-in, not bundled with checkout); the customer may object to direct marketing at any time | — | as above | no marketing-specific PDPC instrument found | PDPA s.19, s.32(2) | read |
| Data subject rights (s.30–33) | Access/copy, portability, objection, erasure; access requests answered without delay | max **30 days** from receipt (s.30) | as above | access notification B.E. 2569 (listed 21 Jul 2569) may add rules or extensions — not read | PDPA s.30; https://www.pdpc.or.th/27840/ | read (30 days); notification unverified |
| Breach notification (s.37(4)) | Notify the PDPC Office without delay; if high risk to customers, also notify the affected customers with remedial measures | where feasible within **72 hours** of becoming aware; exempt if unlikely to result in risk | as above | none seen | PDPA s.37(4); reporting page https://www.pdpc.or.th/17259/ | read |
| Security (s.37(1)) | Appropriate security measures meeting the PDPC minimum standard | standard itself not read | as above | none seen | PDPA s.37(1) | read (duty); standard unverified |
| DPO (s.41) | Required if core activity is processing sensitive (s.26) data, or regular monitoring of a large amount of data per PDPC thresholds | thresholds not read | as above | none seen | PDPA s.41; https://www.pdpc.or.th/18074/ (government agencies only) | read (rule); thresholds unverified |
| Cross-border transfer (s.28) | Applies if servers, email or analytics providers are outside Thailand: destination needs adequate protection per PDPC rules, or an exception (e.g. consent after being told, or necessary for the contract) | PDPC rules not read | as above | none seen | PDPA s.28; https://www.pdpc.or.th/2500/, https://www.pdpc.or.th/2507/ | read (rule); PDPC rules unverified |
| Retention / deletion (s.37(3)) | Must have a system to erase or destroy data when the retention period ends, the purpose lapses, the customer asks, or consent is withdrawn (legal-claim and legal-duty exceptions) | no fixed period in the Act | as above | deletion notification B.E. 2567 not read | PDPA s.37(3); https://www.pdpc.or.th/7020/ | read (duty); notification unverified |
| Sensitive data (s.26) | Health data is sensitive and needs explicit consent. Whether supplement/cosmetic purchase history counts as health data is **not settled by the Act text** | — | as above | none seen | PDPA s.26 | unverified (classification) |
| Cookies | No PDPC cookie guidance for businesses found | — | — | none seen | https://cookiechecker.pdpc.or.th (not read) | unverified |
