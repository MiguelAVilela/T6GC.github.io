const BROKER_URL = 'wss://broker.hivemq.com:8884/mqtt';
const PREFIXO = 'miguelavilela/t6gc';
const TOPICOS = [
  'sensores', 'status', 'modo/state', 'estufa/status',
  'ventoinha/state', 'lampada/state', 'bomba/state', 'peltier/state'
];
const ROTULOS_PELTIER = { HEAT: 'Esquentando', COOL: 'Esfriando', OFF: 'Desligada' };

const $ = (id) => document.getElementById(id);

let modoAutomatico = true;
const estados = { ventoinha: false, lampada: false, bomba: false, peltier: 'OFF' };

const client = mqtt.connect(BROKER_URL, {
  clientId: 'web_t6gc_' + Math.random().toString(16).substring(2, 10),
  clean: true,
  reconnectPeriod: 3000,
  connectTimeout: 10000
});

client.on('connect', () => {
  $('dot-broker').classList.add('online');
  $('txt-broker').textContent = 'Broker Conectado';
  TOPICOS.forEach((t) => client.subscribe(`${PREFIXO}/${t}`));
});

client.on('error', (err) => {
  console.error('Erro na conexão MQTT:', err);
  $('txt-broker').textContent = 'Erro no Broker';
});

client.on('close', () => {
  $('dot-broker').classList.remove('online');
  $('txt-broker').textContent = 'Reconectando...';
});

client.on('message', (topic, message) => {
  const payload = message.toString();

  if (topic === `${PREFIXO}/sensores`) {
    try {
      const { temperatura, umidade } = JSON.parse(payload);
      $('valor-temp').textContent = `${temperatura.toFixed(1)} °C`;
      $('valor-umid').textContent = `${umidade.toFixed(1)} %`;
      $('ultima-atualizacao').textContent = `Última leitura às ${new Date().toLocaleTimeString('pt-BR')}`;
    } catch (e) {
      console.error('Erro ao ler JSON dos sensores:', e);
    }
  } else if (topic === `${PREFIXO}/status`) {
    const online = payload === 'online';
    $('dot-esp').classList.toggle('online', online);
    $('txt-esp').textContent = online ? 'ESP32 Online' : 'ESP32 Offline';
  } else if (topic === `${PREFIXO}/modo/state`) {
    atualizarModo(payload === 'AUTO');
  } else if (topic === `${PREFIXO}/estufa/status`) {
    $('status-estufa').textContent = payload;
  } else if (topic === `${PREFIXO}/peltier/state`) {
    atualizarInterfacePeltier(payload);
  } else if (topic.endsWith('/state')) {
    const dispositivo = topic.split('/').at(-2);
    if (dispositivo in estados) atualizarInterface(dispositivo, payload === 'ON');
  }
});

function atualizarModo(auto) {
  modoAutomatico = auto;
  const btn = $('btn-modo');
  btn.textContent = auto ? 'Modo: Automático' : 'Modo: Manual';
  btn.classList.toggle('manual', !auto);
}

function atualizarInterface(dispositivo, ligado) {
  estados[dispositivo] = ligado;
  $(`card-${dispositivo}`).classList.toggle('ativo', ligado);
  $(`status-${dispositivo}`).textContent = ligado ? 'Ligada' : 'Desligada';
  const btn = $(`btn-${dispositivo}`);
  btn.textContent = ligado ? 'Desligar' : 'Ligar';
  btn.classList.toggle('ligado', ligado);
}

function atualizarInterfacePeltier(modo) {
  estados.peltier = ROTULOS_PELTIER[modo] ? modo : 'OFF';
  $('card-peltier').classList.toggle('ativo', estados.peltier !== 'OFF');
  $('btn-peltier-heat').classList.toggle('ligado', estados.peltier === 'HEAT');
  $('btn-peltier-cool').classList.toggle('ligado', estados.peltier === 'COOL');
  $('status-peltier').textContent = ROTULOS_PELTIER[estados.peltier];
}

$('btn-modo').addEventListener('click', () => {
  client.publish(`${PREFIXO}/modo/set`, modoAutomatico ? 'MANUAL' : 'AUTO');
});

document.querySelectorAll('button[data-dispositivo]').forEach((botao) => {
  botao.addEventListener('click', () => {
    const disp = botao.dataset.dispositivo;
    const novo = !estados[disp];
    client.publish(`${PREFIXO}/${disp}/set`, novo ? 'ON' : 'OFF');
    atualizarInterface(disp, novo);
  });
});

document.querySelectorAll('button[data-peltier]').forEach((botao) => {
  botao.addEventListener('click', () => {
    const modo = botao.dataset.peltier;
    client.publish(`${PREFIXO}/peltier/set`, modo);
    atualizarInterfacePeltier(modo);
  });
});
