# India PIN-code suggestions dataset

`india-pincode-centroids.json` is generated from GeoNames' India postal-code file (`IN.zip`, `IN.txt`):

- Source: <https://download.geonames.org/export/zip/IN.zip>
- Dataset information and attribution: <https://www.geonames.org/>
- License: Creative Commons Attribution 4.0 (<https://creativecommons.org/licenses/by/4.0/>)

The generator averages the GeoNames coordinates for each six-digit Indian PIN code. These are approximate centroids, not official postal boundaries or road distances. The API uses them only to suggest candidate PIN codes within a 10 km straight-line radius; admins must verify actual service coverage before adding them.

To refresh the bundled data, download and extract `IN.zip`, then run from the project root:

```powershell
npm run data:build-india-pincodes --workspace @medigo/api -- "C:\path\to\IN.txt"
```
