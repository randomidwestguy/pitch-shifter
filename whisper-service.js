// Runs sherpa-onnx Whisper in its own process so the window never freezes.
const sherpa = require('sherpa-onnx-node');
const os = require('os');
let dir = null;
const rec = {};

function make(task) {
  return new sherpa.OfflineRecognizer({
    featConfig: { sampleRate: 16000, featureDim: 80 },
    modelConfig: {
      whisper: { encoder: `${dir}/base-encoder.int8.onnx`, decoder: `${dir}/base-decoder.int8.onnx`, language: '', task },
      tokens: `${dir}/base-tokens.txt`,
      numThreads: Math.max(1, Math.min(4, os.cpus().length - 1)),
      provider: 'cpu', debug: false
    }
  });
}

function decode(task, samples) {
  rec[task] = rec[task] || make(task); // translate is only loaded the first time it's needed
  const s = rec[task].createStream();
  // sung lines can pack in more words than sherpa-onnx allows by default
  try { s.setOption('max_tokens_per_second', '20'); s.setOption('max_context_tokens', '440'); } catch {}
  s.acceptWaveform({ sampleRate: 16000, samples });
  rec[task].decode(s);
  return rec[task].getResult(s);
}

process.parentPort.on('message', ({ data: m }) => {
  try {
    if (m.t === 'load') { dir = m.dir; rec.transcribe = make('transcribe'); process.parentPort.postMessage({ t: 'ready' }); return; }
    if (m.t === 'run') {
      const samples = Float32Array.from(m.x);
      const a = decode('transcribe', samples);
      const lang = String(a.lang || '').replace(/[<>|]/g, '') || 'en';
      // Whisper's own translate task, on the same original audio
      const english = lang === 'en' ? '' : decode('translate', samples).text;
      process.parentPort.postMessage({ t: 'done', id: m.id, r: { lang, text: a.text, english } });
    }
  } catch (e) {
    process.parentPort.postMessage({ t: 'err', id: m.id, msg: String((e && e.message) || e) });
  }
});
