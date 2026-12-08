export function resolveIssue(category, stage) {
  const supported = [
    "property",
    "consumer",
    "employment",
    "family",
    "criminal",
    "money",
  ];
  if (!supported.includes(category))
    return {
      category: null,
      guide: null,
      referral: true,
      urgent: stage === "urgent",
    };
  return {
    category,
    guide: ["property", "consumer", "employment"].includes(category)
      ? category
      : null,
    referral: false,
    urgent: stage === "urgent",
  };
}
