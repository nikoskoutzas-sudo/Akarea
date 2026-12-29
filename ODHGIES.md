# Οδηγίες

1. Στο Colab εκτελέστε την εκπαίδευση και το κελί «Αρχεία για την εφαρμογή». Κατεβαίνουν model.onnx και classes.json.
2. Στο github.com: New repository → όνομα π.χ. akarea → Public → Create.
3. "uploading an existing file": σύρετε ΟΛΑ τα αρχεία αυτού του φακέλου μαζί με model.onnx και classes.json → Commit changes.
4. Settings → Pages → Source: Deploy from a branch → main, / (root) → Save.
5. Σε λίγα λεπτά εμφανίζεται η διεύθυνση. Ανοίξτε την στο κινητό.
6. Android (Chrome): μενού → Προσθήκη στην αρχική οθόνη. iPhone (Safari): Κοινοποίηση → Προσθήκη στην οθόνη Αφετηρίας.

Για χρήση χωρίς ίντερνετ, ανοίξτε την εφαρμογή δύο φορές με σύνδεση και κάντε έναν δοκιμαστικό έλεγχο.
Σε δημόσιο repository το μοντέλο σας είναι ορατό σε όλους.

## Εκπαίδευση από τις φωτογραφίες της εφαρμογής
Σελίδα «Εκπαίδευση»: σημειώστε, αποθηκεύστε, πατήστε «Λήψη πακέτου». Το ekpaidefsi.zip ανεβαίνει απευθείας στο κελί 2 του Colab, χωρίς Roboflow. Κρατήστε και τις αρχικές φωτογραφίες.

## Εναλλακτικές για το Google Colab
- **Kaggle Notebooks** (δωρεάν GPU T4/P100 εβδομαδιαία, χωρίς αποσυνδέσεις τόσο συχνές όσο το Colab). Ανεβάστε το `ekpaidefsi.zip` ως Dataset και τρέξτε το `train_local.py` (ή `yolo`).
- **Lightning AI Studios** (δωρεάν GPU ώρες/μήνα με VS Code περιβάλλον στον browser).
- **Τοπικά στον υπολογιστή σας**: εγκαταστήστε `pip install ultralytics onnx onnxslim` και τρέξτε:
  `python3 train_local.py ekpaidefsi.zip`
  (θα δημιουργήσει αυτόματα `model.onnx` σε μέγεθος `960×960` συμβατό με το `model.js` και `classes.json`).
- **Φόρτωση χωρίς ανέβασμα στο GitHub**: αν δεν υπάρχουν `model.onnx` / `classes.json` δίπλα στο `index.html`, εμφανίζεται πλέον επιλογή τοπικής φόρτωσης μέσα από την εφαρμογή.
