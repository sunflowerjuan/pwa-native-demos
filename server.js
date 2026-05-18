const path = require("path");
const crypto = require("crypto");
const express = require("express");
const {
  generateRegistrationOptions,
  verifyRegistrationResponse,
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
} = require("@simplewebauthn/server");

const app = express();
const port = process.env.PORT || 3000;

const rpName = "PWA Native Demos";
const userStore = new Map();

app.use(express.json({ limit: "2mb" }));
app.use("/public", express.static(path.join(__dirname, "public")));
app.use(express.static(__dirname, { extensions: ["html"] }));

function getHostName(host = "") {
  return String(host).split(":")[0];
}

function getRequestProtocol(req) {
  return process.env.ORIGIN
    ? new URL(process.env.ORIGIN).protocol.replace(":", "")
    : req.headers["x-forwarded-proto"] || req.protocol || "http";
}

function getRequestHost(req) {
  if (process.env.ORIGIN) {
    return new URL(process.env.ORIGIN).host;
  }
  return req.headers["x-forwarded-host"] || req.headers.host || `localhost:${port}`;
}

function getRequestOrigin(req) {
  if (process.env.ORIGIN) {
    return process.env.ORIGIN;
  }
  return `${getRequestProtocol(req)}://${getRequestHost(req)}`;
}

function getRequestRpID(req) {
  return process.env.RP_ID || getHostName(getRequestHost(req));
}

function getUser(userName) {
  if (!userStore.has(userName)) {
    userStore.set(userName, {
      id: crypto.randomUUID(),
      userName,
      credentials: [],
      currentChallenge: null,
    });
  }

  return userStore.get(userName);
}

function getCredentialById(user, credentialID) {
  return user.credentials.find((credential) => credential.id === credentialID);
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    rpID: process.env.RP_ID || "dynamic",
    origin: process.env.ORIGIN || "dynamic",
    users: userStore.size,
  });
});

app.post("/api/webauthn/register/options", async (req, res) => {
  try {
    const rpID = getRequestRpID(req);
    const userName = String(req.body.userName || "").trim();

    if (!userName) {
      return res
        .status(400)
        .json({ error: "Debes ingresar un nombre de usuario." });
    }

    const user = getUser(userName);
    const options = await generateRegistrationOptions({
      rpName,
      rpID,
      userName: user.userName,
      userID: Buffer.from(user.id, "utf8"),
      attestationType: "none",
      supportedAlgorithmIDs: [-7, -257],
      excludeCredentials: user.credentials.map((credential) => ({
        id: credential.id,
        transports: credential.transports,
      })),
      authenticatorSelection: {
        residentKey: "preferred",
        userVerification: "preferred",
      },
    });

    user.currentChallenge = options.challenge;
    return res.json(options);
  } catch (error) {
    return res
      .status(500)
      .json({ error: error.message || "No se pudieron generar las opciones." });
  }
});

app.post("/api/webauthn/register/verify", async (req, res) => {
  try {
    const expectedOrigin = getRequestOrigin(req);
    const expectedRPID = getRequestRpID(req);
    const { userName, credential } = req.body;
    const user = getUser(String(userName || "").trim());

    let verification;
    try {
      verification = await verifyRegistrationResponse({
        response: credential,
        expectedChallenge: user.currentChallenge,
        expectedOrigin,
        expectedRPID,
        requireUserVerification: false,
      });
    } catch (error) {
      return res.status(400).json({ verified: false, error: error.message });
    }

    const { verified, registrationInfo } = verification;

    if (verified && registrationInfo) {
      const credentialRecord = {
        id: registrationInfo.credential.id,
        publicKey: registrationInfo.credential.publicKey,
        counter: registrationInfo.credential.counter,
        transports: credential.response?.transports || [],
      };

      const existingCredential = getCredentialById(user, credentialRecord.id);
      if (!existingCredential) {
        user.credentials.push(credentialRecord);
      }
    }

    user.currentChallenge = null;
    return res.json({ verified });
  } catch (error) {
    return res
      .status(500)
      .json({
        verified: false,
        error: error.message || "No se pudo verificar el registro.",
      });
  }
});

app.post("/api/webauthn/authenticate/options", async (req, res) => {
  try {
    const rpID = getRequestRpID(req);
    const userName = String(req.body.userName || "").trim();

    if (!userName) {
      return res
        .status(400)
        .json({ error: "Debes ingresar un nombre de usuario." });
    }

    const user = getUser(userName);

    if (!user.credentials.length) {
      return res
        .status(404)
        .json({
          error: "Ese usuario todavia no tiene credenciales registradas.",
        });
    }

    const options = await generateAuthenticationOptions({
      rpID,
      userVerification: "preferred",
      allowCredentials: user.credentials.map((credential) => ({
        id: credential.id,
        transports: credential.transports,
      })),
    });

    user.currentChallenge = options.challenge;
    return res.json(options);
  } catch (error) {
    return res
      .status(500)
      .json({
        error:
          error.message ||
          "No se pudieron generar las opciones de autenticacion.",
      });
  }
});

app.post("/api/webauthn/authenticate/verify", async (req, res) => {
  try {
    const expectedOrigin = getRequestOrigin(req);
    const expectedRPID = getRequestRpID(req);
    const { userName, credential } = req.body;
    const user = getUser(String(userName || "").trim());
    const authenticator = getCredentialById(user, credential.id);

    if (!authenticator) {
      return res
        .status(404)
        .json({
          verified: false,
          error: "No se encontro la credencial registrada.",
        });
    }

    let verification;
    try {
      verification = await verifyAuthenticationResponse({
        response: credential,
        expectedChallenge: user.currentChallenge,
        expectedOrigin,
        expectedRPID,
        credential: {
          id: authenticator.id,
          publicKey: authenticator.publicKey,
          counter: authenticator.counter,
          transports: authenticator.transports,
        },
        requireUserVerification: false,
      });
    } catch (error) {
      return res.status(400).json({ verified: false, error: error.message });
    }

    const { verified, authenticationInfo } = verification;
    if (verified) {
      authenticator.counter = authenticationInfo.newCounter;
    }

    user.currentChallenge = null;
    return res.json({ verified });
  } catch (error) {
    return res
      .status(500)
      .json({
        verified: false,
        error: error.message || "No se pudo verificar la autenticacion.",
      });
  }
});

app.delete("/api/webauthn/credentials/:userName", (req, res) => {
  const userName = String(req.params.userName || "").trim();
  const user = userStore.get(userName);

  if (!user) {
    return res.status(404).json({ ok: false, error: "Usuario no encontrado." });
  }

  user.credentials = [];
  user.currentChallenge = null;
  return res.json({ ok: true });
});

app.get(/^(?!\/api).*/, (_req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

if (require.main === module) {
  const localOrigin = process.env.ORIGIN || `http://localhost:${port}`;
  app.listen(port, () => {
    console.log(`PWA Native Demos disponible en ${localOrigin}`);
  });
}

module.exports = app;
