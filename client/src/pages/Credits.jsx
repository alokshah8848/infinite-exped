import { useTitle } from '../api.js';
import { tr } from '../i18n/index.js';
import { Footer } from '../ui.jsx';
import photos from '../photo-credits.json';
export default function Credits() {
  useTitle('Credits');
  return (<><main className="page"><h1>{tr('Credits')}</h1>
    <h2>{tr('3D views')}</h2><ul className="credit-list">
      <li>Mountain heights: <a href="https://registry.opendata.aws/terrain-tiles/">{tr('Terrain Tiles')}</a> (Mapzen and partners). SRTM and GMTED2010 data courtesy of the U.S. Geological Survey; ETOPO1 data from NOAA.</li>
      <li>Satellite colours: <a href="https://cloudless.eox.at">{tr('EOxCloudless')}</a> by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), <a href="https://creativecommons.org/licenses/by/4.0/">{tr('CC BY 4.0')}</a>. Clouds removed and colours adjusted by us.</li>
      <li>People and movements: <a href="https://github.com/microsoft/Microsoft-Rocketbox">{tr('Microsoft Rocketbox')}</a>, copyright Microsoft, MIT licence (<a href="/world/people/LICENSE.txt">read it</a>). Clothing details added.</li>
      <li>Rocks, plants, street objects and ground textures: <a href="https://polyhaven.com">{tr('Poly Haven')}</a>, CC0.</li>
    </ul><p>{tr('The 3D views show real terrain, but trails, roads, camps and buildings in them are illustrations. Do not use them to find your way.')}</p>
    <h2>{tr('Photos')}</h2><p>{tr('These photos come from Wikimedia Commons and are used under the licences shown. They have been resized.')}</p>
    <ul className="credits">{photos.map((p) => <li key={p.url}><img src={p.url} alt="" loading="lazy" /><span><a href={p.source}>{p.alt}</a><br />{p.credit}, {p.license}</span></li>)}</ul></main><Footer /></>);
}
