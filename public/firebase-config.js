// Public Firebase Web App configuration for hosted and Capacitor builds.
window.FIREBASE_CONFIG = {
    "apiKey":  "AIzaSyBEOnNejAD3hCli104hKqH1jaJlTo6hdL4",
    "authDomain":  "coca-cola-experiences.firebaseapp.com",
    "projectId":  "coca-cola-experiences",
    "messagingSenderId":  "113007573544",
    "appId":  "1:113007573544:web:defb2c6548eeffd2e9131d"
};
// The native Android/iOS app and local previews call the API on the deployed Vercel site.
window.CCE_API_BASE = 'https://coke-experiences.vercel.app';
// Verification models backend (FirstNN, DrinkNN, FraudNN) on Modal: selfie and Coke-video checks go here instead of Gemini.
// Off: checks run through the Vercel API with an OpenAI vision model (fast). Uncomment to use the Modal models instead.
// window.CCE_VERIFY_API = 'https://lakshya16jain--house-to-home-verify-web.us-east.modal.run';
// Fallback when the fast check is unavailable (for example no OpenAI credit): the verification models on Modal (slower).
window.CCE_FALLBACK_API = 'https://lakshya16jain--house-to-home-verify-web.us-east.modal.run';
