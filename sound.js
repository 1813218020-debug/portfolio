// One synthetic kit. No samples, network, autoplay or microphone permission.
function createKit(){
  let audio, bus, noise;
  function unlock(){
    if(!audio){
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return false;
      audio=new Audio({latencyHint:'interactive'});
      bus=audio.createDynamicsCompressor();
      bus.threshold.value=-11;
      bus.ratio.value=5;
      bus.attack.value=.002;
      bus.release.value=.12;
      bus.connect(audio.destination);
      noise=audio.createBuffer(1,audio.sampleRate,audio.sampleRate);
      const data=noise.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    }
    if(audio.state!=='running')audio.resume();
    return true;
  }
  function envelope(source,t,len,amp){
    const gain=audio.createGain();
    gain.gain.setValueAtTime(.0001,t);
    gain.gain.linearRampToValueAtTime(amp,t+.003);
    gain.gain.exponentialRampToValueAtTime(.0001,t+len);
    source.connect(gain);gain.connect(bus);
  }
  function tone(type,hz,end,t,len,amp,slide=.07){
    const osc=audio.createOscillator();osc.type=type;
    osc.frequency.setValueAtTime(hz,t);
    osc.frequency.exponentialRampToValueAtTime(end,t+slide);
    envelope(osc,t,len,amp);
    osc.start(t);osc.stop(t+len+.01);
  }
  function hiss(type,hz,t,len,amp){
    const src=audio.createBufferSource();src.buffer=noise;
    const eq=audio.createBiquadFilter();eq.type=type;eq.frequency.value=hz;eq.Q.value=.88;
    src.connect(eq);envelope(eq,t,len,amp);
    src.start(t,Math.random()*.3);src.stop(t+len+.01);
  }
  function sound(n,t=audio.currentTime){
    switch(n){
    case 0:
      tone('sine',168,49,t,.54,.89,.095);
      hiss('lowpass',2000,t,.026,.32);break;
    case 1:
      tone('triangle',283,170,t,.17,.38);
      hiss('highpass',1450,t,.27,.62);break;
    case 2:
      hiss('highpass',7100,t,.096,.4);break;
    case 3:
      for(const delay of [0,.011,.025,.038])hiss('bandpass',1560,t+delay,delay<.03?.045:.32,.66);
      break;
    case 4:
      tone('sine',186,98,t,.41,.69,.12);break;
    case 5:
      tone('triangle',357,293.66,t,.48,.43,.025);
      tone('sine',880,880,t,.12,.12);break;
    case 6:
      tone('sine',392,392,t,.67,.45);
      tone('sine',1179,1179,t,.27,.18);break;
    case 7:
      tone('sine',587.33,587.33,t,1.16,.35);
      tone('sine',879,879,t,.83,.18);
      tone('sine',1479.98,1479.98,t,.48,.095);break;
    }
  }
  return {unlock,sound,get now(){return audio?.currentTime||0}};
}
