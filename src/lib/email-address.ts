export function isEmailAddress(value: string) {
  const [local, domain, extra] = value.split("@");
  return value.length <= 254 && extra === undefined && !!local && local.length <= 64 &&
    !local.startsWith(".") && !local.endsWith(".") && !local.includes("..") &&
    /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local) &&
    !!domain && domain.includes(".") && domain.split(".").every(
      label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)
    );
}
