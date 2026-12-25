export const sms = {
  name: "sms",
  accepts: (address) => /^\+\d{8,15}$/.test(address)
};
