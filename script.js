const URL_BROKER = 'wss://broker.hivemq.com:8884/mqtt';
const PREFIXO = 'miguelavilela/t6gc';
const TOPICOS = [
  'sensores', 'status', 'modo/state', 'estufa/status',
  'ventoinha/state', 'lampada/state', 'bomba/state', 'peltier/state'
];
const ROTULOS_PELTIER = { HEAT: 'A aquecer', COOL: 'A arrefecer', OFF: 'Desligada' };

const obterElemento = (id) => document.getElementById(id);

let modoAutomatico = true;
const estados = { ventoinha: false, lampada: false, bomba: false, peltier: 'OFF' };

const clienteMqtt = mqtt.connect(URL_BROKER, {
  clientId: 'web_t6gc_' + Math.random().toString(16).substring(2, 10),
  clean: true,
  reconnectPeriod: 3000,
  connectTimeout: 10000
});

clienteMqtt.on('connect', () => {
  obterElemento('ponto-broker').classList.add('online');
  obterElemento('texto-broker').textContent = 'Broker Conectado';
  TOPICOS.forEach((topico) => clienteMqtt.subscribe(`${PREFIXO}/${topico}`));
});

clienteMqtt.on('error', (erro) => {
  console.error('Erro na ligação MQTT:', erro);
  obterElemento('texto-broker').textContent = 'Erro no Broker';
});

clienteMqtt.on('close', () => {
  obterElemento('ponto-broker').classList.remove('online');
  obterElemento('texto-broker').textContent = 'A religar...';
});

clienteMqtt.on('message', (topico, mensagem) => {
  const carga = mensagem.toString();

  if (topico === `${PREFIXO}/sensores`) {
    try {
      const { temperatura, umidade } = JSON.parse(carga);
      obterElemento('valor-temp').textContent = `${temperatura.toFixed(1)} °C`;
      obterElemento('valor-umid').textContent = `${umidade.toFixed(1)} %`;
      obterElemento('ultima-atualizacao').textContent = `Última leitura às ${new Date().toLocaleTimeString('pt-PT')}`;
    } catch (erro) {
      console.error('Erro ao ler JSON dos sensores:', erro);
    }
  } else if (topico === `${PREFIXO}/status`) {
    const online = carga === 'online';
    obterElemento('ponto-esp').classList.toggle('online', online);
    obterElemento('texto-esp').textContent = online ? 'ESP32 Online' : 'ESP32 Offline';
  } else if (topico === `${PREFIXO}/modo/state`) {
    atualizarModo(carga === 'AUTO');
  } else if (topico === `${PREFIXO}/estufa/status`) {
    obterElemento('estado-estufa').textContent = carga;
  } else if (topico === `${PREFIXO}/peltier/state`) {
    atualizarInterfacePeltier(carga);
  } else if (topico.endsWith('/state')) {
    const dispositivo = topico.split('/').at(-2);
    if (dispositivo in estados) atualizarInterface(dispositivo, carga === 'ON');
  }
});

function atualizarModo(automatico) {
  modoAutomatico = automatico;
  const botao = obterElemento('botao-modo');
  botao.textContent = automatico ? 'Modo: Automático' : 'Modo: Manual';
  botao.classList.toggle('manual', !automatico);
}

function atualizarInterface(dispositivo, ligado) {
  estados[dispositivo] = ligado;
  obterElemento(`cartao-${dispositivo}`).classList.toggle('ativo', ligado);
  obterElemento(`estado-${dispositivo}`).textContent = ligado ? 'Ligada' : 'Desligada';
  const botao = obterElemento(`botao-${dispositivo}`);
  botao.textContent = ligado ? 'Desligar' : 'Ligar';
  botao.classList.toggle('ligado', ligado);
}

function atualizarInterfacePeltier(modo) {
  estados.peltier = ROTULOS_PELTIER[modo] ? modo : 'OFF';
  obterElemento('cartao-peltier').classList.toggle('ativo', estados.peltier !== 'OFF');
  obterElemento('botao-peltier-aquecer').classList.toggle('ligado', estados.peltier === 'HEAT');
  obterElemento('botao-peltier-arrefecer').classList.toggle('ligado', estados.peltier === 'COOL');
  obterElemento('estado-peltier').textContent = ROTULOS_PELTIER[estados.peltier];
}

obterElemento('botao-modo').addEventListener('click', () => {
  clienteMqtt.publish(`${PREFIXO}/modo/set`, modoAutomatico ? 'MANUAL' : 'AUTO');
});

document.querySelectorAll('button[data-dispositivo]').forEach((botao) => {
  botao.addEventListener('click', () => {
    const dispositivo = botao.dataset.dispositivo;
    const novoEstado = !estados[dispositivo];
    clienteMqtt.publish(`${PREFIXO}/${dispositivo}/set`, novoEstado ? 'ON' : 'OFF');
    atualizarInterface(dispositivo, novoEstado);
  });
});

document.querySelectorAll('button[data-peltier]').forEach((botao) => {
  botao.addEventListener('click', () => {
    const modo = botao.dataset.peltier;
    clienteMqtt.publish(`${PREFIXO}/peltier/set`, modo);
    atualizarInterfacePeltier(modo);
  });
});
