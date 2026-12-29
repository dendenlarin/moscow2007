"""Вырезка модели поверхности для подготовки игры, только блоки вокруг Москвы.
Ho & Hengl, GEDTM30 v1.2, OpenTopography, CC BY 4.0, doi:10.5069/G9BV7DT1.
Уточнение формы склонов по Mapzen Terrain Tiles, Skadi (USGS SRTM и GMTED2010).
"""
from pathlib import Path
import hashlib
import urllib.request
import ssl
import certifi
import numpy as np
import rasterio
from rasterio.windows import from_bounds
from rasterio.transform import array_bounds

CACHE=Path('.cache/dem')
GED='https://opentopography.s3.sdsc.edu/raster/GEDTM30/GEDTM30_be/gedtm_rf_m_30m_s_20060101_20151231_go_epsg.4326.3855_v1.2.tif'
SKADI={55:'63c6093906e5a4a40f113b1c31fb3d3acb7734abae0034f03f7e7d70d8688aba',
       56:'36353fbe66452f3a07e72aaee233e8daab24965c8edd54d792da4b33dae2ad82'}


def main():
    CACHE.mkdir(parents=True,exist_ok=True)
    for lat,digest in SKADI.items():
        name=f'N{lat}E037.hgt.gz'
        path=CACHE/name
        if not path.exists():
            ctx=ssl.create_default_context(cafile=certifi.where())
            url=f'https://s3.amazonaws.com/elevation-tiles-prod/skadi/N{lat}/{name}'
            with urllib.request.urlopen(url,timeout=60,context=ctx) as source:
                data=source.read(30*1024*1024)
            assert hashlib.sha256(data).hexdigest()==digest
            path.write_bytes(data)
        assert hashlib.sha256(path.read_bytes()).hexdigest()==digest
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',
            GDAL_HTTP_CONNECTTIMEOUT='12',GDAL_HTTP_TIMEOUT='100',GDAL_HTTP_MAX_RETRY='2',
            GDAL_HTTP_RETRY_DELAY='2',GDAL_HTTP_MULTIRANGE='SERIAL',CURL_CA_BUNDLE=certifi.where()):
        with rasterio.open('/vsicurl/'+GED) as src:
            assert src.width>1000000 and src.height>500000
            print(src.transform,src.tags().get('VERTICAL_DATUM'),flush=True)
            window=from_bounds(37.05,55.45,38.04,56.09,src.transform).round_offsets().round_lengths()
            assert window.width<=3600 and window.height<=2500
            dem=src.read(1,window=window)
            transform=src.window_transform(window)
            print(dem.shape,array_bounds(*dem.shape,transform),float(dem.min()),float(dem.max()),flush=True)
    assert np.isfinite(dem).all() and dem.min()>50 and dem.max()<400
    print('SHA256 float32',hashlib.sha256(dem.tobytes()).hexdigest())
    np.savez(CACHE/'gedtm30.npz',dem=dem,transform=np.array(transform))


if __name__=='__main__':
    main()
