// Addresses to show to Players: the Public address first when there is one, then the local network addresses.

/**
 * @param {{port: number, addresses: string[], publicAddress?: string}} options
 * @returns {string[]}
 */
export function playerUrls({ port, addresses, publicAddress }) {
  const hosts = addresses.length ? addresses : ["127.0.0.1"];
  const local = hosts.map((host) => `http://${host}:${port}/`);
  if (!publicAddress) return local;
  return [publicAddress.endsWith("/") ? publicAddress : `${publicAddress}/`, ...local];
}
