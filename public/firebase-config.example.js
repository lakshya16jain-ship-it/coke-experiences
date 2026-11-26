// Copy this file to firebase-config.js and paste your web app config from
// Firebase console > Project settings > General > Your apps > SDK setup and configuration > Config.
// These values are public identifiers, not secrets; access is controlled by firestore.rules and storage.rules.
window.FIREBASE_CONFIG = {
  apiKey: "YOUR_API_KEY",
  authDomain: "YOUR_PROJECT.firebaseapp.com",
  projectId: "YOUR_PROJECT",
  storageBucket: "YOUR_PROJECT.appspot.com",
  messagingSenderId: "000000000000",
  appId: "1:000000000000:web:0000000000000000"
};
window.FIREBASE_REGION = 'northamerica-northeast1'; // must match functions/index.js
