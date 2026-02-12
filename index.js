const qrcode = require("qrcode-terminal");
const pino = require("pino");
const {
  default: makeWASocket,
  useMultiFileAuthState,
  DisconnectReason
} = require("@whiskeysockets/baileys");

function extraerTexto(msg) {
  return (
    msg.message?.conversation ||
    msg.message?.extendedTextMessage?.text ||
    msg.message?.imageMessage?.caption ||
    msg.message?.videoMessage?.caption ||
    ""
  );
}

async function start() {
  const { state, saveCreds } = await useMultiFileAuthState("auth");

  const sock = makeWASocket({
    auth: state,
    logger: pino({ level: "silent" })
  });

  sock.ev.on("creds.update", saveCreds);

  sock.ev.on("connection.update", (update) => {
    const { connection, lastDisconnect, qr } = update;

    if (qr) {
      console.log("Escanea este QR en WhatsApp -> Dispositivos vinculados -> Vincular");
      qrcode.generate(qr, { small: true });
    }

    if (connection === "open") {
      console.log("Conectado a WhatsApp correctamente");
    }

    if (connection === "close") {
      const code = lastDisconnect?.error?.output?.statusCode;
      console.log("Conexion cerrada. Codigo:", code);

      if (code !== DisconnectReason.loggedOut) start();
      else console.log("Sesion cerrada. Borra la carpeta 'auth' y vuelve a vincular.");
    }
  });

  sock.ev.on("messages.upsert", async ({ messages }) => {
    const msg = messages[0];
    if (!msg?.message) return;

    if (msg.key.remoteJid === "status@broadcast") return;
    if (msg.key.fromMe) return;

    const chat = msg.key.remoteJid;
    const mensaje = extraerTexto(msg).toLowerCase().trim();

    if (mensaje === "hola") {
      await sock.sendMessage(chat, { text: "Hola, como estas?" });
    }
  });
}

start();
