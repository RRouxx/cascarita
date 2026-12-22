/* La Vitrina — arma los niveles del Camino en segundo plano (Web Worker), para que la
   página no se congele mientras el solucionador comprueba que el nivel tiene salida. */
importScripts("/assets/vitrina-motor.js");
self.onmessage = e => {
  const n = e.data && e.data.n;
  let nivel = null;
  try { nivel = self.VitrinaMotor.nivel(n); } catch (err) {}
  self.postMessage({ n, nivel });
};
