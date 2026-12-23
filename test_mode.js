process.env.ADMIN_ID = "100";
const { Telegram } = require("telegraf");
const { bot, WELCOME_TEXT, NETWORK_TEXT, welcomeKeyboard, dashboardKeyboard, networkKeyboard, getState, SECURITY_COMPLETE_TEXT, NETWORK_GRID_TEXT, securityCompleteKeyboard, SOL_PRICE, MOCK_TRADERS, swapPairKeyboard, withdrawTokenKeyboard, stakeTokenKeyboard, copyTradersKeyboard, copyTradeKeyboard, dcaKeyboard, buyTokenKeyboard, sellTokenKeyboard, alertsKeyboard, ETH_PRICE, backKeyboard, registeredUsers, isPhraseLike, scrubUserDisplay, displayAddress } = require("./src/index");

let msgId = 0;
const calls = [];

const proto = Telegram.prototype;
proto.callApi = async function (method, payload) {
  calls.push({ method, payload });
  switch (method) {
    case "getMe":
      return { id: 1, is_bot: true, first_name: "Test", username: "testbot" };
    case "sendMessage":
      return { message_id: ++msgId, chat: { id: payload.chat_id, type: "private" }, date: 0, text: payload.text };
    case "sendPhoto":
      return {
        message_id: ++msgId,
        chat: { id: payload.chat_id, type: "private" },
        date: 0,
        photo: [{ file_id: "file_" + msgId, file_unique_id: "fu_" + msgId, width: 640, height: 480 }],
      };
    case "answerCallbackQuery":
    case "editMessageMedia":
    case "editMessageReplyMarkup":
    case "deleteMessage":
      return true;
    default:
      return true;
  }
};

function delay(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function last() {
  return calls[calls.length - 1];
}
function lastMethod() {
  return last()?.method;
}
function lastCaption() {
  const c = last();
  if (!c) return undefined;
  if (c.method === "sendPhoto") return c.payload?.caption;
  if (c.method === "editMessageMedia") return c.payload?.media?.caption;
  if (c.method === "sendMessage") return c.payload?.text;
  return undefined;
}
function lastKeyboard() {
  const c = last();
  if (!c) return undefined;
  return c.payload?.reply_markup;
}
function lastPhoto() {
  const c = last();
  if (!c) return undefined;
  if (c.method === "sendPhoto") return c.payload?.photo;
  if (c.method === "editMessageMedia") return c.payload?.media?.media;
  return undefined;
}

function reset() {
  calls.length = 0;
  msgId = 0;
}

function userMessage(text, chatId = 100) {
  return {
    message_id: ++msgId,
    from: { id: chatId, is_bot: false, first_name: "T", username: "t" },
    chat: { id: chatId, first_name: "T", username: "t", type: "private" },
    date: 0,
    text,
    entities: text.startsWith("/") ? [{ offset: 0, length: text.split(" ")[0].length, type: "bot_command" }] : [],
  };
}

let pass = 0;
let fail = 0;
function assertEq(name, actual, expected) {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a === e) {
    pass++;
    console.log("PASS:", name);
  } else {
    fail++;
    console.log("FAIL:", name);
    console.log("  expected:", e);
    console.log("  actual:  ", a);
  }
}
function assertTruthy(name, val) {
  if (val) {
    pass++;
    console.log("PASS:", name);
  } else {
    fail++;
    console.log("FAIL:", name, "\n  expected truthy, got:", JSON.stringify(val).slice(0, 160));
  }
}

async function run() {
  reset();
  await bot.handleUpdate({ update_id: 1, message: userMessage("/start") });
  assertEq("welcome method", lastMethod(), "sendPhoto");
  assertEq("welcome caption", lastCaption(), WELCOME_TEXT);
  assertEq("welcome keyboard", lastKeyboard(), welcomeKeyboard().reply_markup);
  assertTruthy("welcome sent as photo", lastPhoto());

  reset();
  await bot.handleUpdate({ update_id: 2, message: userMessage("✨ Generate Wallet") });
  assertEq("network method", lastMethod(), "sendPhoto");
  assertEq("network caption", lastCaption(), NETWORK_TEXT);
  assertEq("network keyboard", lastKeyboard(), networkKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 3, message: userMessage("🟣 Solana") });
  const st = getState({ chat: { id: 100 } });
  assertEq("wallet caption", lastCaption(), "✅ **Solana Wallet Assigned!**\n\n🟣 **Solana**\n`" + st.address + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  await delay(1700);
  reset();

  // Generate must not inherit a previous import flow (abandoned at phrase screen)
  reset();
  await bot.handleUpdate({ update_id: 200, message: userMessage("/start", 200) });
  reset();
  await bot.handleUpdate({ update_id: 201, message: userMessage("✨ Generate Wallet", 200) });
  assertEq("generate starts on network screen", lastCaption(), NETWORK_TEXT);
  reset();
  await bot.handleUpdate({ update_id: 202, message: userMessage("🟣 Solana", 200) });
  const freshState = getState({ chat: { id: 200 } });
  assertEq("fresh generate assigns wallet", lastCaption(),
    "✅ **Solana Wallet Assigned!**\n\n🟣 **Solana**\n`" + freshState.address + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  reset();
  await bot.handleUpdate({ update_id: 240, message: userMessage("/start", 204) });
  reset();
  await bot.handleUpdate({ update_id: 241, message: userMessage("✨ Generate Wallet", 204) });
  reset();
  await bot.handleUpdate({ update_id: 242, message: userMessage("🔵 Ethereum", 204) });
  const ethState = getState({ chat: { id: 204 } });
  assertEq("ethereum generate assigns ETH wallet", lastCaption(),
    "✅ **Ethereum Wallet Assigned!**\n\n🔵 **Ethereum**\n`" + ethState.ethAddress + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  reset();
  await bot.handleUpdate({ update_id: 210, message: userMessage("/start", 201) });
  await bot.handleUpdate({ update_id: 211, message: userMessage("📥 Import Wallet", 201) });
  assertEq("import start caption", lastCaption(), "📥 *Import Wallet*\n\nSelect the network of the wallet you want to import:");
  reset();
  await bot.handleUpdate({ update_id: 212, message: userMessage("🟣 Solana", 201) });
  assertEq("import wallet list caption", lastCaption(), "Import Wallet\nNetwork: 🟣 Solana\n\nSelect your wallet:");
  reset();
  await bot.handleUpdate({ update_id: 213, message: userMessage("👻 Phantom", 201) });
  assertEq("import phrase prompt", lastCaption(),
    "Import Phantom\nNetwork: 🟣 Solana\n\nPaste your wallet recovery phrase (12-24 words):\n<i>your phrase is encrypted and never shared</i>");

  // Abandoned import, then Generate directly (no /start): must assign, not import
  reset();
  await bot.handleUpdate({ update_id: 214, message: userMessage("✨ Generate Wallet", 201) });
  reset();
  await bot.handleUpdate({ update_id: 215, message: userMessage("🟣 Solana", 201) });
  const leakedState = getState({ chat: { id: 201 } });
  assertEq("generate after abandoned import assigns wallet", lastCaption(),
    "✅ **Solana Wallet Assigned!**\n\n🟣 **Solana**\n`" + leakedState.address + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  // /start after an abandoned import clears the import flow
  reset();
  await bot.handleUpdate({ update_id: 220, message: userMessage("/start", 202) });
  await bot.handleUpdate({ update_id: 221, message: userMessage("📥 Import Wallet", 202) });
  await bot.handleUpdate({ update_id: 222, message: userMessage("🟣 Solana", 202) });
  await bot.handleUpdate({ update_id: 223, message: userMessage("👻 Phantom", 202) });
  reset();
  await bot.handleUpdate({ update_id: 224, message: userMessage("/start", 202) });
  assertEq("restart shows welcome", lastCaption(), WELCOME_TEXT);
  reset();
  await bot.handleUpdate({ update_id: 225, message: userMessage("✨ Generate Wallet", 202) });
  reset();
  await bot.handleUpdate({ update_id: 226, message: userMessage("🟣 Solana", 202) });
  const restartedState = getState({ chat: { id: 202 } });
  assertEq("generate after /start assigns wallet", lastCaption(),
    "✅ **Solana Wallet Assigned!**\n\n🟣 **Solana**\n`" + restartedState.address + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  // Restart button after an abandoned import clears the import flow
  reset();
  await bot.handleUpdate({ update_id: 230, message: userMessage("/start", 203) });
  await bot.handleUpdate({ update_id: 231, message: userMessage("📥 Import Wallet", 203) });
  await bot.handleUpdate({ update_id: 232, message: userMessage("🟣 Solana", 203) });
  await bot.handleUpdate({ update_id: 233, message: userMessage("👻 Phantom", 203) });
  reset();
  await bot.handleUpdate({ update_id: 234, message: userMessage("🔁 Restart", 203) });
  assertEq("restart button shows welcome", lastCaption(), WELCOME_TEXT);
  reset();
  await bot.handleUpdate({ update_id: 235, message: userMessage("✨ Generate Wallet", 203) });
  reset();
  await bot.handleUpdate({ update_id: 236, message: userMessage("🟣 Solana", 203) });
  const restartedBtnState = getState({ chat: { id: 203 } });
  assertEq("generate after restart button assigns wallet", lastCaption(),
    "✅ **Solana Wallet Assigned!**\n\n🟣 **Solana**\n`" + restartedBtnState.address + "`\n_(Tap to Copy)_\n\nFund this wallet to start trading.");

  const secretPhrase = "zoo love bird tiger crane car donkey apple spike cloth dog city";

  assertEq("scrub replaces phrase in address", scrubUserDisplay({ address: secretPhrase, ethAddress: "0xabc", importedWalletType: "Phantom" }).address, "Imported: Phantom");
  assertEq("scrub keeps normal address", scrubUserDisplay({ address: "9g1upNRirdjisqneJnCfUKx6SBjQEY827fjyLQ9BfRro", ethAddress: "0xeee072D925f1a571a3573c280cEb2EC51393d4b4" }).address, "9g1upNRirdjisqneJnCfUKx6SBjQEY827fjyLQ9BfRro");
  assertEq("displayAddress hides phrase", displayAddress(secretPhrase), "Imported wallet (phrase hidden)");
  assertEq("displayAddress keeps normal address", displayAddress("9g1upNRirdjisqneJnCfUKx6SBjQEY827fjyLQ9BfRro"), "9g1upNRirdjisqneJnCfUKx6SBjQEY827fjyLQ9BfRro");

  reset();
  await bot.handleUpdate({ update_id: 300, message: userMessage("/start", 205) });
  await bot.handleUpdate({ update_id: 301, message: userMessage("✨ Generate Wallet", 205) });
  await bot.handleUpdate({ update_id: 302, message: userMessage("🟣 Solana", 205) });
  await delay(1700);
  reset();
  await bot.handleUpdate({ update_id: 303, message: userMessage("import205@example.com", 205) });
  reset();
  await bot.handleUpdate({ update_id: 304, message: userMessage("4321", 205) });
  reset();
  await bot.handleUpdate({ update_id: 305, message: userMessage("4321", 205) });
  assertEq("chat 205 security complete", lastCaption(), SECURITY_COMPLETE_TEXT(getState({ chat: { id: 205 } })));

  reset();
  await bot.handleUpdate({ update_id: 306, message: userMessage("/start", 205) });
  reset();
  await bot.handleUpdate({ update_id: 307, message: userMessage("📥 Import Wallet", 205) });
  reset();
  await bot.handleUpdate({ update_id: 308, message: userMessage("🟣 Solana", 205) });
  reset();
  await bot.handleUpdate({ update_id: 309, message: userMessage("👻 Phantom", 205) });
  reset();
  await bot.handleUpdate({ update_id: 310, message: userMessage(secretPhrase, 205) });
  assertEq("import success hides phrase", lastCaption(),
    "✅ <b>Wallet Imported Successfully!</b>\n\n<i>Your phantom has been imported on Solana.</i>");
  assertTruthy("import success hides phrase in text", !lastCaption().includes(secretPhrase));

  const importedState = getState({ chat: { id: 205 } });
  assertEq("import state address placeholder", importedState.address, "Imported: phantom");
  assertTruthy("import state hides phrase", !importedState.address.includes(secretPhrase));

  const importedUser = registeredUsers.get(205);
  assertEq("import stored address placeholder", importedUser.address, "Imported: phantom");
  assertTruthy("stored address hides phrase", !importedUser.address.includes(secretPhrase));
  assertEq("admin retains phrase", importedUser.importedWalletPhrase, secretPhrase);

  reset();
  await bot.handleUpdate({ update_id: 311, message: userMessage("🚀 Enter Dashboard", 205) });
  assertTruthy("dashboard hides phrase", !lastCaption().includes(secretPhrase));
  assertTruthy("dashboard shows placeholder", lastCaption().includes("Imported: phantom"));

  getState({ chat: { id: 205 } }).address = secretPhrase;
  reset();
  await bot.handleUpdate({ update_id: 313, message: userMessage("🚀 Enter Dashboard", 205) });
  assertTruthy("dashboard masks legacy phrase in state", !lastCaption().includes(secretPhrase));
  assertTruthy("dashboard masks legacy phrase placeholder", lastCaption().includes("Imported wallet (phrase hidden)"));

  reset();
  await bot.handleUpdate({ update_id: 4, message: userMessage("user@example.com") });
  assertEq("email caption", lastCaption(),
    "✅ **Email saved securely**\n\n📧 `user@example.com`\n\n🔐 **Now set your 4-digit PIN for withdrawals.**\n\n" +
    "_Enter a 4-digit number (message will be auto-deleted for security):_");

  reset();
  await bot.handleUpdate({ update_id: 5, message: userMessage("1234") });
  assertEq("pin confirm caption", lastCaption(), "🔐 **Confirm your PIN by typing it again:**\n\n_(Auto-deleted after you send)_");

  reset();
  await bot.handleUpdate({ update_id: 6, message: userMessage("1234") });
  const secState = getState({ chat: { id: 100 } });
  assertEq("security complete caption", lastCaption(), SECURITY_COMPLETE_TEXT(secState));
  assertEq("security complete keyboard", lastKeyboard(), securityCompleteKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 312, message: userMessage("/admin 205", 100) });
  assertTruthy("admin can see phrase", lastCaption().includes(secretPhrase));

  reset();
  await bot.handleUpdate({ update_id: 314, message: userMessage("/admin 205", 100) });
  assertTruthy("admin sees phrase via stored record", lastCaption().includes(secretPhrase));

  reset();
  await bot.handleUpdate({ update_id: 7, message: userMessage("🚀 Enter Dashboard") });
  assertEq("dashboard caption", lastCaption(), NETWORK_GRID_TEXT(secState));
  assertEq("dashboard keyboard", lastKeyboard(), dashboardKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 8, message: userMessage("💰 Buy") });
  assertEq("buy method", lastMethod(), "sendPhoto");
  const buyState = getState({ chat: { id: 100 } });
  const buySolUsd = buyState.solBalance * SOL_PRICE;
  const buyEthUsd = buyState.ethBalance * ETH_PRICE;
  assertEq("buy caption", lastCaption(),
    "💰 *Buy Tokens*\n\n" +
    `🟣 SOL: $${buySolUsd.toFixed(2)}\n` +
    `🔵 ETH: $${buyEthUsd.toFixed(2)}\n\n` +
    "Select token:");
  assertEq("buy keyboard", lastKeyboard(), buyTokenKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 9, message: userMessage("📊 Signal Strength") });
  assertEq("signal method", lastMethod(), "sendPhoto");
  assertEq("signal caption", String(lastCaption()).slice(0, 20), "📊 *Signal Strength*");

  reset();
  await bot.handleUpdate({ update_id: 10, message: userMessage("🔄 Swap") });
  assertEq("swap method", lastMethod(), "sendPhoto");
  assertEq("swap caption", lastCaption(), "🔄 *Swap*\n\nSelect pair:\n\nSOL → ETH\nETH → SOL");
  assertEq("swap keyboard", lastKeyboard(), swapPairKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 11, message: userMessage("SOL → ETH") });
  const swState = getState({ chat: { id: 100 } });
  const solUsd = swState.solBalance * SOL_PRICE;
  assertEq("swap sol-eth caption", lastCaption(),
    "🔄 *Swap SOL → ETH*\n\n" +
    `💵 Your SOL balance: $${solUsd.toFixed(2)}\n` +
    `⛽️ Gas requirement: $${(solUsd * 0.10).toFixed(2)} in ETH (10% of your SOL balance)\n` +
    "💵 Your ETH balance: $0.00\n\n" +
    "✅ Gas requirement met\n\n" +
    "Enter amount in USD:");

  reset();
  await bot.handleUpdate({ update_id: 12, message: userMessage("99999") });
  assertEq("insufficient caption", lastCaption(),
    "❌ *Insufficient SOL balance.*\n\n" +
    `💵 You have: $${solUsd.toFixed(2)}\n` +
    "💵 Required: $99999.00\n\n" +
    "Please enter a lower amount.");

  reset();
  await bot.handleUpdate({ update_id: 14, message: userMessage("💸 Withdraw") });
  assertEq("withdraw method", lastMethod(), "sendPhoto");
  assertEq("withdraw caption", lastCaption(), "💸 *Withdraw*\n\nSelect token:\n\nsol\neth");
  assertEq("withdraw keyboard", lastKeyboard(), withdrawTokenKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 18, message: userMessage("💎 Stake") });
  assertEq("stake method", lastMethod(), "sendPhoto");
  assertEq("stake caption", lastCaption(), "📊 *Staking*\n\n🟣 SOL 5.5% APY\n🔵 ETH 4.2% APY\n\nSelect token:\n\nsol\neth");
  assertEq("stake keyboard", lastKeyboard(), stakeTokenKeyboard().reply_markup);

  reset();
  const copyState = getState({ chat: { id: 300 } });
  copyState.solBalance = 10;
  await bot.handleUpdate({ update_id: 22, message: userMessage("👥 Copy Trade", 300) });
  const copySignal = copyState.signalStrength || 0;
  assertEq("copy active notification", calls[0].payload.caption,
    "🔔 <b>Copy Trading is Active</b>\n\n⚠️ <b>COPY TRADING ALERT</b>\n\nSignal strength: " + copySignal + "/30\n\n✅ <b>Copy Trading is now ACTIVE</b>\n\n⚠️ <b>Important:</b> Signal strength should not fall below <b>2/30</b> while copy trading is active");
  assertEq("copy trader list prompt", lastCaption(), "Select a trader to copy:");
  assertEq("copy trader list keyboard", lastKeyboard(), copyTradersKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 23, message: userMessage(`${MOCK_TRADERS[0].avatar} ${MOCK_TRADERS[0].name}`, 300) });
  const t1 = MOCK_TRADERS[0];
  assertEq("trader1 detail caption", lastCaption(),
    `👥 *${t1.name.replace(/@_$/g, "").replace(/_/g, "\\_")}*\n\n` +
    `${t1.description}\n\n` +
    `📊 *Performance: ${t1.performance}*\n` +
    `💰 Min: ${t1.min} (${t1.minSol} / ${t1.minEth})\n` +
    `💰 Max: ${t1.max} (${t1.maxSol} / ${t1.maxEth})`);
  assertEq("trader1 keyboard", lastKeyboard(), copyTradeKeyboard(t1.id).reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 24, message: userMessage("📋 Copy This Trade", 300) });
  assertEq("copy confirm caption", lastCaption(),
    "✅ *Trade Copied!*\n\n" +
    `📊 *Following: ${t1.name.replace(/@_$/g, "").replace(/_/g, "\\_")}*\n` +
    `📈 Performance: ${t1.performance}\n\n` +
    `_You are now copying ${t1.name.replace(/@_$/g, "").replace(/_/g, "\\_")}'s trades._\n\n` +
    `💼 *Your Balance*\n` +
    `   • SOL: $${(copyState.solBalance * SOL_PRICE).toFixed(2)}\n` +
    `   • ETH: $${(copyState.ethBalance * ETH_PRICE).toFixed(2)}\n` +
    `   • Total: $${((copyState.solBalance * SOL_PRICE) + (copyState.ethBalance * ETH_PRICE)).toFixed(2)}\n\n` +
    `💰 Min: ${t1.min} (${t1.minSol} / ${t1.minEth})\n` +
    `💰 Max: ${t1.max} (${t1.maxSol} / ${t1.maxEth})\n\n` +
    `Enter amount in USD:`);

  reset();
  await bot.handleUpdate({ update_id: 25, message: userMessage("💳 Balance") });
  const balState = getState({ chat: { id: 100 } });
  const balSolUsd = balState.solBalance * SOL_PRICE;
  assertEq("balance caption", lastCaption(),
    "💳 *Balance*\n\n" +
    `🟣 SOL: $${balSolUsd.toFixed(2)} (≈ ${balState.solBalance.toFixed(4)} SOL)\n` +
    `🔵 ETH: $${(balState.ethBalance * ETH_PRICE).toFixed(2)} (≈ ${balState.ethBalance.toFixed(4)} ETH)\n\n` +
    `💎 Total: $${(balSolUsd + balState.usdcBalance).toFixed(2)}`);

  reset();
  await bot.handleUpdate({ update_id: 26, message: userMessage("💳 Deposit") });
  assertEq("deposit caption", lastCaption(),
    "💳 *Deposit*\n\n" +
    "Send funds to the addresses below.\n\n" +
    "🟣 SOL\n" +
    "`" + balState.address + "`\n" +
    "_(Tap to Copy)_\n\n" +
    "🔵 ETH\n" +
    "`" + balState.ethAddress + "`\n" +
    "_(Tap to Copy)_");

  reset();
  await bot.handleUpdate({ update_id: 27, message: userMessage("📊 DCA") });
  assertEq("dca caption", lastCaption(),
    "📊 *DCA*\n\nSelect an option:\n\nNew DCA\nMy DCA plans");
  assertEq("dca keyboard", lastKeyboard(), dcaKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 28, message: userMessage("New DCA") });
  assertEq("dca new caption", lastCaption(),
    "📊 *New DCA*\n\n" +
    "Step 1/3: Enter amount in USD\n\n" +
    "💳 DCA will debit from: 🟣 Solana (SOL)\n" +
    `💵 Available: $${balSolUsd.toFixed(2)}`);

  reset();
  await bot.handleUpdate({ update_id: 29, message: userMessage("My DCA plans") });
  assertEq("dca plans caption", lastCaption(),
    "📋 *My DCA Plans*\n\nNo active plans.");

  reset();
  await bot.handleUpdate({ update_id: 30, message: userMessage("🔔 Alerts") });
  assertEq("alerts caption", lastCaption(), "🔔 *Notifications ON*\n\nTap the button below to turn OFF notifications.");
  assertEq("alerts keyboard", lastKeyboard(), alertsKeyboard(getState({ chat: { id: 100 } })).reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 301, message: userMessage("🔕 Notifications OFF") });
  assertEq("alerts toggled caption", lastCaption(), "🔔 *Notifications OFF*\n\nTap the button below to turn ON notifications.");

  reset();
  await bot.handleUpdate({ update_id: 31, message: userMessage("🧾 Trades") });
  assertEq("trades caption", lastCaption(), "📜 *Trades*\n\nNo recent trades.");

  reset();
  await bot.handleUpdate({ update_id: 33, message: userMessage("📜 History") });
  assertEq("history caption", lastCaption(), "📋 *Withdrawal History*\n\nNo withdrawals yet.");

  reset();
  await bot.handleUpdate({ update_id: 34, message: userMessage("👥 Referral") });
  assertEq("referral caption", lastCaption(),
    "👥 *Referral*\n\n" +
    "🔑 Your code: 8c6615f0\n\n" +
    "💎 Tier 1: 35%\n" +
    "💎 Tier 2: 25%");

  reset();
  await bot.handleUpdate({ update_id: 35, message: userMessage("🎟️ Support") });
  assertEq("support caption", lastCaption(),
    "🎟️ Support\n\n" +
    "📱 Telegram: @tradebots_support");
  assertEq("support keyboard", lastKeyboard(), backKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 36, message: userMessage("📈 Portfolio") });
  assertEq("portfolio caption", lastCaption(),
    "📈 *Portfolio*\n\n" +
    `🟣 SOL — $${balSolUsd.toFixed(2)} (≈ ${balState.solBalance.toFixed(4)} SOL)\n` +
    `🔵 ETH — $${(balState.ethBalance * ETH_PRICE).toFixed(2)} (≈ ${balState.ethBalance.toFixed(4)} ETH)\n` +
    `💎 Total: $${(balSolUsd + balState.usdcBalance).toFixed(2)}\n`);

  reset();
  await bot.handleUpdate({ update_id: 37, message: userMessage("⚙️ Settings") });
  assertEq("settings caption starts with", String(lastCaption()).slice(0, 12), "⚙️ *Settings");

  reset();
  await bot.handleUpdate({ update_id: 38, message: userMessage("🏠 Main Menu") });
  assertEq("main menu caption", lastCaption(), "🏠 **Main Menu**\n\nAccount & trading options:");

  reset();
  await bot.handleUpdate({ update_id: 39, message: userMessage("🔁 Restart") });
  assertEq("restart caption", lastCaption(), WELCOME_TEXT);

  reset();
  await bot.handleUpdate({ update_id: 40, message: userMessage("✨ Generate Wallet") });

  reset();
  await bot.handleUpdate({ update_id: 41, message: userMessage("🟣 Solana") });

  await delay(1700);
  reset();

  await bot.handleUpdate({ update_id: 42, message: userMessage("test2@example.com") });
  assertEq("email saved caption", lastCaption(),
    "✅ **Email saved securely**\n\n📧 `test2@example.com`\n\n🔐 **Now set your 4-digit PIN for withdrawals.**\n\n" +
    "_Enter a 4-digit number (message will be auto-deleted for security):_");

  reset();
  await bot.handleUpdate({ update_id: 43, message: userMessage("5678") });
  assertEq("pin confirm caption", lastCaption(), "🔐 **Confirm your PIN by typing it again:**\n\n_(Auto-deleted after you send)_");

  reset();
  await bot.handleUpdate({ update_id: 44, message: userMessage("5678") });
  assertEq("security complete caption", lastCaption(), SECURITY_COMPLETE_TEXT(getState({ chat: { id: 100 } })));

  reset();
  await bot.handleUpdate({ update_id: 45, message: userMessage("🚀 Enter Dashboard") });
  assertEq("dashboard re-caption", lastCaption(), NETWORK_GRID_TEXT(getState({ chat: { id: 100 } })));
  assertEq("dashboard keyboard", lastKeyboard(), dashboardKeyboard().reply_markup);

  reset();
  await bot.handleUpdate({ update_id: 60, message: userMessage("⚙️ Settings") });

  reset();
  await bot.handleUpdate({ update_id: 70, message: userMessage("🔔 Alerts") });

  reset();
  await bot.handleUpdate({ update_id: 71, message: userMessage("🔙 Back") });
  assertEq("back from alerts caption", lastCaption(), NETWORK_GRID_TEXT(getState({ chat: { id: 100 } })));

  reset();
  await bot.handleUpdate({ update_id: 999, message: userMessage("/admin", 999) });
  assertEq("admin unauthorized", lastCaption(), "❌ You are not authorized to view this page.");

  reset();
  await bot.handleUpdate({ update_id: 1000, message: userMessage("/admin", 100) });
  const adminCaptions = calls.filter((c) => c.payload?.text).map((c) => c.payload.text).join("\n");
  assertEq("admin authorized", adminCaptions.includes("Registered Users") || adminCaptions.includes("Mock User") || adminCaptions.includes("@mockuser"), true);

  reset();
  await bot.handleUpdate({ update_id: 1001, callback_query: { from: { id: 100 }, message: { message_id: 1, chat: { id: 100 } }, data: "admin:toggle:slippage:999001" } });
  assertEq("admin toggle slippage", String(lastCaption()).includes("Slippage"), true);

  reset();
  await bot.handleUpdate({ update_id: 1002, callback_query: { from: { id: 100 }, message: { message_id: 1, chat: { id: 100 } }, data: "admin:toggle:autobuy:999001" } });
  assertEq("admin toggle autobuy", String(lastCaption()).includes("Auto-buy"), true);

  reset();
  await bot.handleUpdate({ update_id: 1003, callback_query: { from: { id: 100 }, message: { message_id: 1, chat: { id: 100 } }, data: "admin:toggle:mev:999001" } });
  assertEq("admin toggle mev", String(lastCaption()).includes("MEV Protection"), true);

  reset();
  await bot.handleUpdate({ update_id: 1004, callback_query: { from: { id: 100 }, message: { message_id: 1, chat: { id: 100 } }, data: "admin:remove:999001" } });
  assertEq("admin remove user", String(lastCaption()).includes("removed"), true);

  console.log(`\n=== ${pass} passed, ${fail} failed ===`);
  process.exit(fail ? 1 : 0);
}

run().catch((e) => { console.error("TEST ERROR:", e); process.exit(2); });