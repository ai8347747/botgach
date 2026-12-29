import WebSocket from 'ws';
export function createBinanceStream(symbol) {
  return new WebSocket('wss://stream.binance.com:9443/ws/' + symbol + '@ticker');
}
