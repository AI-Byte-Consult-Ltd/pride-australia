window.PRIDE = (function(){
  const API = "https://n8n.aibyteconsult.com/webhook/pride-api";
  const TEAM = "0x523da324Fe038360fe08799c2bb3e9B5172BfDcC";
  const TOKEN = "0x7Cb97A776A49E272BaccAd31396405a94f3Fb3f8";
  const LINKS = {
    auction: "https://n8n.aibyteconsult.com/webhook/pride-auction",
    capsule: "https://n8n.aibyteconsult.com/webhook/pride-capsule",
    vote: "https://n8n.aibyteconsult.com/webhook/pride-vote",
    hunt: "https://n8n.aibyteconsult.com/webhook/pride-hunt",
    buy: "https://n8n.aibyteconsult.com/webhook/buy-pride"
  };
  const MOBILE = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
  async function api(params){
    const u = API + "?" + new URLSearchParams(params).toString();
    const r = await fetch(u, {cache:"no-store"});
    return r.json();
  }
  async function wallet(){
    const eth = window.ethereum;
    if (!eth) throw new Error("No wallet found in this browser.");
    const [acc] = await eth.request({method:"eth_requestAccounts"});
    const chain = await eth.request({method:"eth_chainId"});
    if (chain !== "0x1") await eth.request({method:"wallet_switchEthereumChain", params:[{chainId:"0x1"}]});
    return {eth, acc: acc.toLowerCase()};
  }
  function openInWallet(page){
    const url = LINKS[page];
    const bare = url.replace(/^https:\/\//, "");
    return `<a class="btn" href="https://metamask.app.link/dapp/${bare}">Open in MetaMask</a>` +
           `<a class="btn" href="https://link.trustwallet.com/open_url?coin_id=60&url=${encodeURIComponent(url)}">Open in Trust Wallet</a>`;
  }
  function esc(s){ return String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
  function setStatus(el, text, kind){ el.className = "status" + (kind ? " " + kind : ""); el.textContent = text; }
  function nav(current){
    const items = [["auction","Auction of firsts"],["capsule","Time capsule"],["vote","Holder vote"],["hunt","Treasure hunt"],["buy","Buy PRIDE packages"]];
    return '<nav class="more">' + items.filter(i => i[0] !== current).map(i => `<a href="${LINKS[i[0]]}">${i[1]}</a>`).join("") + '</nav>';
  }
  return {API, TEAM, TOKEN, LINKS, MOBILE, api, wallet, openInWallet, esc, setStatus, nav};
})();
