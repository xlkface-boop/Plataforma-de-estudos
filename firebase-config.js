
// firebase-config.js
const firebaseConfig = {
  apiKey: "AIzaSyAIIdu3sQf0fl8q24-Uk00eKliC83w5I1w",
  authDomain: "plataforma-de-estudos-10091.firebaseapp.com",
  projectId: "plataforma-de-estudos-10091",
  storageBucket: "plataforma-de-estudos-10091.firebasestorage.app",
  messagingSenderId: "493172980609",
  appId: "1:493172980609:web:5135ec81dc949b1b5f8680",
};

// Inicializa o Firebase apenas uma vez
if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const db = firebase.firestore();
