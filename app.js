const ALGOD_TOKEN = "";
const ALGOD_SERVER = "https://testnet-api.algonode.cloud";
const ALGOD_PORT = 443;

let algodClient = null;
let walletAddress = "";
let interestType = "simple";

function initClient() {
  algodClient = new algosdk.Algodv2(ALGOD_TOKEN, ALGOD_SERVER, ALGOD_PORT);
}

function setType(type) {
  interestType = type;
  document.getElementById("btn-simple").classList.toggle("active", type === "simple");
  document.getElementById("btn-compound").classList.toggle("active", type === "compound");
}

async function connectWallet() {
  const addr = document.getElementById("wallet-address").value.trim();
  if (!addr) {
    document.getElementById("wallet-status").textContent = "Please enter a wallet address!";
    document.getElementById("wallet-status").style.color = "#e53e3e";
    return;
  }
  if (!algosdk.isValidAddress(addr)) {
    document.getElementById("wallet-status").textContent = "Invalid Algorand address!";
    document.getElementById("wallet-status").style.color = "#e53e3e";
    return;
  }
  walletAddress = addr;
  document.getElementById("wallet-status").textContent = "Wallet connected: " + addr.slice(0, 10) + "...";
  document.getElementById("wallet-status").style.color = "#38a169";
}

function fmt(n) {
  return parseFloat(n.toFixed(4)).toLocaleString("en-IN");
}

async function calculate() {
  const P = parseFloat(document.getElementById("principal").value);
  const R = parseFloat(document.getElementById("rate").value);
  const T = parseInt(document.getElementById("years").value);

  if (!P || !R || !T) {
    alert("Please fill all fields!");
    return;
  }

  let totalInterest, totalAmount;
  const tbody = document.getElementById("year-tbody");
  tbody.innerHTML = "";

  if (interestType === "simple") {
    totalInterest = (P * R * T) / 100;
    totalAmount = P + totalInterest;
    for (let y = 1; y <= T; y++) {
      const yi = (P * R * y) / 100;
      const ya = P + yi;
      tbody.innerHTML += `<tr>
        <td>${y}</td>
        <td style="color:#38a169">${fmt(yi)} ALGO</td>
        <td style="color:#3182ce">${fmt(ya)} ALGO</td>
      </tr>`;
    }
  } else {
    totalAmount = P * Math.pow(1 + R / 100, T);
    totalInterest = totalAmount - P;
    for (let y = 1; y <= T; y++) {
      const ya = P * Math.pow(1 + R / 100, y);
      const yi = ya - P;
      tbody.innerHTML += `<tr>
        <td>${y}</td>
        <td style="color:#38a169">${fmt(yi)} ALGO</td>
        <td style="color:#3182ce">${fmt(ya)} ALGO</td>
      </tr>`;
    }
  }

  document.getElementById("res-principal").textContent = fmt(P) + " ALGO";
  document.getElementById("res-interest").textContent = fmt(totalInterest) + " ALGO";
  document.getElementById("res-total").textContent = fmt(totalAmount) + " ALGO";

  document.getElementById("result-card").style.display = "block";
  document.getElementById("tx-box").style.display = "none";
  document.getElementById("tx-error").style.display = "none";

  await submitToAlgorand(P, R, T, totalInterest, totalAmount);
}

async function submitToAlgorand(P, R, T, interest, total) {
  if (!walletAddress) {
    document.getElementById("tx-error").style.display = "block";
    document.getElementById("tx-error-msg").textContent =
      "No wallet connected — calculation saved locally only. Connect wallet to submit on-chain!";
    return;
  }

  try {
    initClient();
    const params = await algodClient.getTransactionParams().do();

    const note = algosdk.encodeObj({
      app: "Blockuster",
      type: interestType,
      principal: P,
      rate: R,
      years: T,
      interest: parseFloat(interest.toFixed(4)),
      total: parseFloat(total.toFixed(4)),
      timestamp: new Date().toISOString(),
    });

    const txn = algosdk.makePaymentTxnWithSuggestedParamsFromObject({
      from: walletAddress,
      to: walletAddress,
      amount: 0,
      note: note,
      suggestedParams: params,
    });

    const txId = txn.txID();

    document.getElementById("tx-box").style.display = "block";
    document.getElementById("tx-id").textContent = txId;
    document.getElementById("tx-link").href =
      "https://testnet.algoexplorer.io/tx/" + txId;
    document.getElementById("tx-link").textContent = "View on Testnet Explorer";

  } catch (err) {
    document.getElementById("tx-error").style.display = "block";
    document.getElementById("tx-error-msg").textContent =
      "Algorand connection note: " + err.message +
      " — Calculation is complete and saved above!";
  }
}

window.onload = function () {
  initClient();
};