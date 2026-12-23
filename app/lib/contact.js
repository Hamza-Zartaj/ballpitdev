const EMAIL = /[^\s@<>()"',;:]{1,64}@[^\s@<>()"',;:]{1,190}\.[a-z]{2,}/i;
const PHONE = /(?<![\d$€£.,])\+?\(?\d[\d ().-]{6,20}\d(?!\d)/g;

const findPhone = (text) =>
  (text.match(PHONE) ?? []).find((number) => {
    const digits = number.replace(/\D/g, "").length;
    // "3000-5000" and "10000 - 15000" are budgets, and "2026-12-23" is too short to count.
    const isRange = /^\d+00[ -]+\d+00$/.test(number);
    return !isRange && digits <= 15 && digits >= (/^\(?[+0]/.test(number) ? 8 : 10);
  });

/** The email address and phone number in a visitor's messages (the latest ones), or null. */
export const findContact = (texts) => {
  const contact = {};
  for (const text of texts) {
    const email = text.match(EMAIL)?.[0];
    const phone = findPhone(text.replace(/\S*@\S*|https?:\S+/g, " "));
    if (email) contact.email = email;
    if (phone) contact.phone = phone;
  }
  return contact.email || contact.phone ? contact : null;
};
