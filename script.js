const URL_BROKER = 'wss://broker.hivemq.com:8884/mqtt';
const PREFIXO = 'miguelavilela/t6gc';
const TOPICOS = ['sensores', 'status', 'modo/state', 'estufa/status', 'ventoinha/state', 'lampada/state', 'bomba/state', 'peltier/state'];
const ROTULOS_PELTIER = { HEAT: 'Esquentando', COOL: 'Esfriando', OFF: 'Desligada' };
const obterElemento = (id) => document.getElementById(id);

let modoAutomatico = true;
const estados = { ventoinha: false, lampada: false, bomba: false, peltier: 'OFF' };

const clienteMqtt = mqtt.connect(URL_BROKER, {
  clientId: 'web_t6gc_' + Math.random().toString(16).slice(2, 10),
  clean: true,
  reconnectPeriod: 3000
});

clienteMqtt.on('connect', () => {
  obterElemento('ponto-broker').classList.add('online');
  obterElemento('texto-broker').textContent = 'Broker Conectado';
  TOPICOS.forEach((t) => clienteMqtt.subscribe(`${PREFIXO}/${t}`));
});

clienteMqtt.on('error', () => { obterElemento('texto-broker').textContent = 'Erro no Broker'; });
clienteMqtt.on('close', () => {
  obterElemento('ponto-broker').classList.remove('online');
  obterElemento('texto-broker').textContent = 'Reconectando...';
});

clienteMqtt.on('message', (topico, mensagem) => {
  const carga = mensagem.toString();
  if (topico === `${PREFIXO}/sensores`) {
    try {
      const { temperatura, umidade } = JSON.parse(carga);
      obterElemento('valor-temp').textContent = `${temperatura.toFixed(1)} °C`;
      obterElemento('valor-umid').textContent = `${umidade.toFixed(1)} %`;
      obterElemento('ultima-atualizacao').textContent = `Última leitura às ${new Date().toLocaleTimeString('pt-BR')}`;
    } catch (e) { console.error(e); }
  } else if (topico === `${PREFIXO}/status`) {
    const online = carga === 'online';
    obterElemento('ponto-esp').classList.toggle('online', online);
    obterElemento('texto-esp').textContent = online ? 'ESP32 Online' : 'ESP32 Offline';
  } else if (topico === `${PREFIXO}/modo/state`) atualizarModo(carga === 'AUTO');
  else if (topico === `${PREFIXO}/estufa/status`) obterElemento('estado-estufa').textContent = carga;
  else if (topico === `${PREFIXO}/peltier/state`) atualizarInterfacePeltier(carga);
  else if (topico.endsWith('/state')) {
    const disp = topico.split('/').at(-2);
    if (disp in estados) atualizarInterface(disp, carga === 'ON');
  }
});

function atualizarModo(automatico) {
  modoAutomatico = automatico;
  const btn = obterElemento('botao-modo');
  btn.textContent = automatico ? 'Modo: Automático' : 'Modo: Manual';
  btn.classList.toggle('manual', !automatico);
}

function atualizarInterface(disp, ligado) {
  estados[disp] = ligado;
  obterElemento(`cartao-${disp}`).classList.toggle('ativo', ligado);
  obterElemento(`estado-${disp}`).textContent = ligado ? 'Ligada' : 'Desligada';
  const btn = obterElemento(`botao-${disp}`);
  btn.textContent = ligado ? 'Desligar' : 'Ligar';
  btn.classList.toggle('ligado', ligado);
}

function atualizarInterfacePeltier(modo) {
  estados.peltier = ROTULOS_PELTIER[modo] ? modo : 'OFF';
  obterElemento('cartao-peltier').classList.toggle('ativo', estados.peltier !== 'OFF');
  obterElemento('botao-peltier-esquentar').classList.toggle('ligado', estados.peltier === 'HEAT');
  obterElemento('botao-peltier-esfriar').classList.toggle('ligado', estados.peltier === 'COOL');
  obterElemento('estado-peltier').textContent = ROTULOS_PELTIER[estados.peltier];
}

obterElemento('botao-modo').addEventListener('click', () => clienteMqtt.publish(`${PREFIXO}/modo/set`, modoAutomatico ? 'MANUAL' : 'AUTO'));
document.querySelectorAll('button[data-dispositivo]').forEach((b) => b.addEventListener('click', () => {
  const disp = b.dataset.dispositivo, novo = !estados[disp];
  clienteMqtt.publish(`${PREFIXO}/${disp}/set`, novo ? 'ON' : 'OFF');
  atualizarInterface(disp, novo);
}));
document.querySelectorAll('button[data-peltier]').forEach((b) => b.addEventListener('click', () => {
  clienteMqtt.publish(`${PREFIXO}/peltier/set`, b.dataset.peltier);
  atualizarInterfacePeltier(b.dataset.peltier);
}));
