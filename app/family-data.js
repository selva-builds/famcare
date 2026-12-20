// core.js reads this. It stays empty until the parent's real answers arrive.
globalThis.FAM = { today: "2026-01-01", targets: {}, chats: {}, faq: [], scenarios: {}, shift: (date, days) => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10) };
