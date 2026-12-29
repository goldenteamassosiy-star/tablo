{
  const id = location.pathname.split('/').pop(), view = Overlay.mount(document.getElementById('o'));
  let skew = 0, state = null;
  const connect = () => {
    const es = new EventSource('/api/rooms/' + id);
    es.onmessage = e => {
      const d = JSON.parse(e.data);
      skew = d.now - Date.now();
      if (d.state) state = Overlay.clean(d.state);   // after a server restart keep the last picture
    };
    es.onerror = () => { if (es.readyState === 2) setTimeout(connect, 3000); };
  };
  connect();
  setInterval(() => { if (state) view.draw(state, Date.now() + skew); }, 100);
}
