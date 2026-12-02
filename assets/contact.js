/* Skybirds — contact form.
   There is no server and no endpoint: the form composes a mailto: in the
   visitor's own mail app. That is the whole contract, which is why the page
   can promise that nothing typed here is stored anywhere.

   Gated so a no-JS visitor still has the plain form and the email address in
   the footer: nothing is hidden, the button just falls back to the browser's
   default submit. */
(() => {
  const EMAIL = "hello@skybirds.tech";
  const REQUIRED = ["name", "email"];
  const OPTIONAL = ["org", "street", "msg"];
  const ADDRESS = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

  const val = (value) => String(value || "").replace(/\s+/g, " ").trim();

  /* Pure: takes the fields, returns a mailto URL or null when unusable. */
  const composeMailto = (fields) => {
    const name = val(fields.name);
    const email = val(fields.email);
    if (!name || !ADDRESS.test(email)) return null;
    const org = val(fields.org);
    const street = val(fields.street);
    const msg = String(fields.msg || "").trim();
    const subject = street ? `Corridor enquiry — ${street}` : `Corridor enquiry — ${org || name}`;
    const body = [
      `Name: ${name}`,
      org ? `Organization: ${org}` : "",
      `Email: ${email}`,
      street ? `Street: ${street}` : "",
      "",
      msg,
    ]
      .join("\n")
      .replace(/\n{3,}/g, "\n\n")
      .trim();
    return `mailto:${EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  if (typeof window !== "undefined") window.SkybirdsContact = { composeMailto, EMAIL };
  if (typeof document === "undefined") return;

  const form = document.getElementById("contactform");
  if (!form) return;
  const status = document.getElementById("contactstatus");
  const say = (text) => {
    if (status) status.textContent = text;
  };

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = {};
    [...REQUIRED, ...OPTIONAL].forEach((key) => {
      const input = form.elements[key];
      fields[key] = input ? input.value : "";
    });

    const missing = REQUIRED.filter((key) => !val(fields[key]));
    const badEmail = Boolean(val(fields.email)) && !ADDRESS.test(val(fields.email));

    REQUIRED.forEach((key) => {
      const input = form.elements[key];
      if (!input) return;
      const invalid = missing.includes(key) || (key === "email" && badEmail);
      input.setAttribute("aria-invalid", invalid ? "true" : "false");
    });

    if (missing.length || badEmail) {
      say(badEmail ? "That email address looks incomplete." : "A name and an email address are enough to start.");
      const first = form.elements[missing[0] || "email"];
      if (first) first.focus();
      return;
    }

    const href = composeMailto(fields);
    if (!href) return;
    say("Opening your mail app — if nothing happens, email hello@skybirds.tech.");
    window.location.href = href;
  });

  form.addEventListener("input", (event) => {
    if (event.target && event.target.getAttribute("aria-invalid") === "true") {
      event.target.setAttribute("aria-invalid", "false");
    }
  });
})();
