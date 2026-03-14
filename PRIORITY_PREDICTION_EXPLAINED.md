# How Priority Prediction Works in CivicLens

## Overview

CivicLens uses a **hybrid AI system** that combines:
1. **Text Analysis** (NLP keyword matching) - 60% weight
2. **Image Classification** (CNN MobileNetV2) - 40% weight

This creates a **priorityScore** (0-1) that determines if an issue is Low, Medium, High, or Urgent.

---

## Part 1: Text-Based Priority (60% Weight)

### How It Works

The system scans the **title + description** for specific keywords to determine urgency.

### Keyword Categories

**🔴 URGENT Keywords (Priority = 1.0):**
```javascript
emergency, urgent, critical, immediate, danger, collapse, 
flood, fire, accident, injury, blocked road, no water, 
sewage overflow, gas leak, electrocution
```

**🟠 HIGH Keywords (Priority = 0.75):**
```javascript
broken, severe, serious, dangerous, risk, leaking, overflow
```

**🟢 LOW Keywords (Priority = 0.25):**
```javascript
minor, small, cosmetic
```

**🟡 MEDIUM (Default = 0.5):**
- If no keywords match, defaults to Medium

### Code Implementation

```javascript
function inferPriorityFromText(title, description) {
  const text = `${title} ${description}`.toLowerCase();
  
  const urgent = /\b(emergency|urgent|critical|...)\b/i;
  const high = /\b(broken|severe|serious|...)\b/i;
  const low = /\b(minor|small|cosmetic)\b/i;
  
  if (urgent.test(text)) return "Urgent";  // Score: 1.0
  if (high.test(text)) return "High";      // Score: 0.75
  if (low.test(text)) return "Low";        // Score: 0.25
  return "Medium";                          // Score: 0.5
}
```

### Examples

| Title + Description | Detected Keywords | Text Priority | Text Score |
|---------------------|-------------------|---------------|------------|
| "Emergency! Open manhole on main road" | emergency | **Urgent** | 1.0 |
| "Broken streetlight causing danger" | broken, danger | **Urgent** | 1.0 |
| "Severe pothole damaging vehicles" | severe | **High** | 0.75 |
| "Garbage pile near park" | (none) | **Medium** | 0.5 |
| "Minor crack in sidewalk" | minor | **Low** | 0.25 |

---

## Part 2: Image-Based Severity (40% Weight)

### How It Works

1. **ML Model** (MobileNetV2) predicts the issue category from the uploaded image
2. Each category has a **pre-defined severity weight** based on safety risk
3. Model confidence is multiplied by severity weight

### Image Severity Weights

```javascript
const IMAGE_SEVERITY = {
  open_manhole: 0.95,      // 🔴 CRITICAL - Safety hazard, fall risk
  potholes: 0.85,          // 🟠 HIGH - Vehicle damage, accidents
  garbage: 0.7,            // 🟡 MODERATE - Health, aesthetics
  streetlight_bad: 0.6,    // 🟡 MODERATE - Safety concern at night
  road_normal: 0.2,        // 🟢 LOW - No issue
  streetlight_good: 0.2    // 🟢 LOW - No issue
};
```

### Why These Weights?

| Category | Weight | Reasoning |
|----------|--------|-----------|
| **open_manhole** | 0.95 | Life-threatening: People can fall in, severe injuries |
| **potholes** | 0.85 | High risk: Vehicle damage, motorcycle accidents |
| **garbage** | 0.70 | Moderate: Health hazard, attracts pests, bad smell |
| **streetlight_bad** | 0.60 | Moderate: Safety issue at night, crime risk |
| **road_normal** | 0.20 | Low: No actual problem detected |
| **streetlight_good** | 0.20 | Low: No actual problem detected |

### Image Score Calculation

```javascript
imageScore = IMAGE_SEVERITY[predicted_class] × model_confidence

Example:
- Predicted class: "open_manhole"
- Model confidence: 0.92 (92%)
- Image severity: 0.95
- imageScore = 0.95 × 0.92 = 0.874
```

---

## Part 3: Priority Fusion (Combining Text + Image)

### Fusion Formula

```javascript
priorityScore = (0.6 × textScore) + (0.4 × imageScore)
```

### Why 60/40 Split?

- **Text (60%):** Higher weight because users explicitly describe urgency
- **Image (40%):** Lower weight because ML can be uncertain or misclassify

### Complete Example

**Scenario:** Citizen reports "Emergency! Open manhole on main road" with image

**Step 1: Text Analysis**
```
Title: "Emergency! Open manhole on main road"
Keywords detected: "emergency"
Text Priority: Urgent
Text Score: 1.0
```

**Step 2: Image Classification**
```
ML Model predicts: "open_manhole"
Confidence: 92%
Image Severity: 0.95
Image Score: 0.95 × 0.92 = 0.874
```

**Step 3: Fusion**
```
priorityScore = (0.6 × 1.0) + (0.4 × 0.874)
              = 0.6 + 0.3496
              = 0.9496
```

**Step 4: Final Priority Label**
```
Score: 0.9496 → Label: URGENT
```

---

## Part 4: Priority Label Assignment

Based on the final priorityScore, the system assigns a label:

```javascript
if (priorityScore > 0.85) → "Urgent"
else if (priorityScore > 0.65) → "High"
else if (priorityScore > 0.35) → "Medium"
else → "Low"
```

### Priority Thresholds

| Score Range | Label | Color | Admin Action |
|-------------|-------|-------|--------------|
| 0.85 - 1.0 | **Urgent** | 🔴 Red | Immediate response required |
| 0.65 - 0.85 | **High** | 🟠 Orange | Priority handling within 24h |
| 0.35 - 0.65 | **Medium** | 🟡 Yellow | Normal processing |
| 0.0 - 0.35 | **Low** | 🟢 Green | Can be scheduled |

---

## Real-World Examples

### Example 1: Critical Safety Issue

**Input:**
- Title: "Urgent! Open manhole without cover"
- Description: "Dangerous open manhole on busy street, someone could fall"
- Image: Photo of uncovered manhole

**Processing:**
```
Text Analysis:
- Keywords: "urgent", "dangerous"
- Text Priority: Urgent
- Text Score: 1.0

Image Analysis:
- ML Prediction: open_manhole (confidence: 0.89)
- Image Severity: 0.95
- Image Score: 0.95 × 0.89 = 0.846

Fusion:
- priorityScore = (0.6 × 1.0) + (0.4 × 0.846)
- priorityScore = 0.6 + 0.338 = 0.938

Final: URGENT (0.938)
```

### Example 2: Moderate Issue

**Input:**
- Title: "Garbage pile near residential area"
- Description: "Accumulated waste for 3 days"
- Image: Photo of garbage

**Processing:**
```
Text Analysis:
- Keywords: (none matched)
- Text Priority: Medium
- Text Score: 0.5

Image Analysis:
- ML Prediction: garbage (confidence: 0.87)
- Image Severity: 0.7
- Image Score: 0.7 × 0.87 = 0.609

Fusion:
- priorityScore = (0.6 × 0.5) + (0.4 × 0.609)
- priorityScore = 0.3 + 0.244 = 0.544

Final: MEDIUM (0.544)
```

### Example 3: Text-Only (No Image)

**Input:**
- Title: "Broken streetlight"
- Description: "Streetlight not working for 2 weeks"
- Image: None

**Processing:**
```
Text Analysis:
- Keywords: "broken"
- Text Priority: High
- Text Score: 0.75

Image Analysis:
- No image provided
- Uses text score only

Fusion:
- priorityScore = 0.75 (text only)

Final: HIGH (0.75)
```

### Example 4: Conflicting Signals

**Input:**
- Title: "Minor pothole"
- Description: "Small pothole on side road"
- Image: Photo showing large, deep pothole

**Processing:**
```
Text Analysis:
- Keywords: "minor", "small"
- Text Priority: Low
- Text Score: 0.25

Image Analysis:
- ML Prediction: potholes (confidence: 0.91)
- Image Severity: 0.85
- Image Score: 0.85 × 0.91 = 0.774

Fusion:
- priorityScore = (0.6 × 0.25) + (0.4 × 0.774)
- priorityScore = 0.15 + 0.310 = 0.460

Final: MEDIUM (0.460)
```
*Note: Image evidence overrides misleading text*

---

## Priority Order for Admin Dashboard

Issues are sorted by:
1. **Priority Order** (Urgent=4, High=3, Medium=2, Low=1)
2. **Date** (newest first within same priority)

```javascript
const PRIORITY_ORDER = { 
  Low: 1, 
  Medium: 2, 
  High: 3, 
  Urgent: 4 
};
```

This ensures urgent issues always appear at the top of the admin dashboard.

---

## Model Training Basis

The ML model (MobileNetV2) was trained on:

- **Dataset:** ~4,000-5,000 civic issue images
- **Classes:** 6 categories (garbage, open_manhole, potholes, etc.)
- **Training:** Transfer learning from ImageNet
- **Accuracy:** ~78-85% validation accuracy

The model learns to recognize visual patterns:
- **Open manholes:** Dark circular holes in roads
- **Potholes:** Damaged road surfaces with cracks
- **Garbage:** Waste piles, litter, trash bags
- **Streetlights:** Light poles (working vs broken)

---

## Key Advantages of This System

1. **Objective:** Removes human bias in prioritization
2. **Fast:** Instant priority assignment on submission
3. **Accurate:** Combines text context with visual evidence
4. **Explainable:** Clear rules and weights
5. **Adjustable:** Weights and thresholds can be tuned
6. **Multilingual:** Supports Hindi keywords too

---

## Limitations

1. **Keyword-dependent:** Text analysis relies on specific words
2. **ML uncertainty:** Image classification not 100% accurate
3. **Fixed weights:** Severity weights are pre-defined, not learned
4. **Single issue:** Can't handle multiple issues in one image
5. **Context-blind:** Doesn't understand location importance

---

## Future Improvements

1. **Deep learning for text:** Use BERT/GPT for better text understanding
2. **Dynamic weights:** Learn optimal fusion weights from data
3. **Context awareness:** Consider location, time, weather
4. **Multi-modal transformers:** Joint text-image understanding
5. **Feedback loop:** Learn from admin corrections

