# CivicLens – Database Schema (MongoDB)

## User

| Field | Type | Description |
|-------|------|-------------|
| name | String | Required. |
| email | String | Required, unique, lowercase. |
| password | String | Required, hashed; select: false. |
| role | String | enum: `"citizen"` \| `"admin"` \| `"worker"`, default `"citizen"`. |
| assignedAreas | [String] | Worker only; e.g. ["JP Nagar", "BTM"]. |
| skillType | String | Worker only; e.g. Roads, Sanitation, Streetlight, Infrastructure, General. |
| profileLocation | { label, placeId, lat, lng } | Optional. |
| timestamps | | createdAt, updatedAt. |

---

## Issue

| Field | Type | Description |
|-------|------|-------------|
| title | String | Required. |
| description | String | Required. |
| category | String | enum: Sanitation, Roads, Infrastructure, Streetlight, Normal, Other. |
| location, locationArea, locationLandmark, locationPincode, locationDistrict, locationExactDetails | String | Location fields. |
| latitude, longitude | Number | Optional. |
| priority | String | Low \| Medium \| High \| Urgent. |
| priorityOrder | Number | 1–4 for sorting. |
| **priorityScore** | Number | **AI 0–1 score (fusion of text + image severity).** |
| imagePath | String | Upload path. |
| status | String | **New \| Assigned \| In Progress \| Pending \| Completed \| Resolved**, default New. |
| **assignedTo** | ObjectId ref User | **Worker assigned to this issue.** |
| **assignedAt** | Date | When assigned. |
| **completionProof** | { imagePath, notes, completedAt } | **Worker completion proof.** |
| **completedAt** | Date | When marked completed. |
| **auditLog** | [{ action, userId, at, details }] | **Audit trail.** |
| supportCount | Number | Upvote count. |
| reportedBy | ObjectId ref User | Required. |
| supporters | [ObjectId ref User] | Upvoters. |
| timestamps | | createdAt, updatedAt. |

**Indexes:** `{ status, createdAt }`, `{ reportedBy }`, `{ assignedTo, status }`, `{ priorityOrder, createdAt }`.
