// Listens to the laptop server for receiver status and hits.

export function connect({ onHit, onStatus }) {
  const source = new EventSource('/events');
  source.onmessage = (message) => {
    const event = JSON.parse(message.data);
    if (event.type === 'hit') onHit();
    else if (event.type === 'pi_up') onStatus('up');
    else if (event.type === 'pi_down') onStatus('down');
    else if (event.type === 'pi_checking') onStatus('checking');
  };
  source.onerror = () => onStatus('down'); // the browser reconnects on its own
}
