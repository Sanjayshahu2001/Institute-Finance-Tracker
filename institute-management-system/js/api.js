// Yahan apna Google Apps Script ka URL paste karna jo tumne Deploy kiya tha
const SCRIPT_URL = "https://script.google.com/macros/s/AKfycbzbbKB86QieJRF3JHgou7ug91sbF5Y2rismdUZSTDHcgjqntrspApfP2v2bKN4bkYuH/exec";

// Data bhejne ke liye (Form Submit ke time use hoga)
async function postToSheet(payload) {
    const response = await fetch(SCRIPT_URL, {
        method: "POST",
        body: JSON.stringify(payload)
    });
    return await response.json();
}

// Data lane ke liye (Dashboard aur Reports ke liye)
async function getFromSheet(type) {
    const response = await fetch(`${SCRIPT_URL}?type=${type}`);
    const data = await response.json();
    return data;
}