// The address was already read by URL, which writes every form of IPv4 as four numbers.
export const isIPv4 = (host:string)=>/^\d{1,3}(\.\d{1,3}){3}$/.test(host) && host.split('.').every(part=>+part<256)
