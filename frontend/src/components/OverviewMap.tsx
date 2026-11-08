import React, { useMemo, useCallback, useRef, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, MarkerF, MarkerClusterer, InfoWindowF, HeatmapLayerF } from '@react-google-maps/api';

interface OverviewMapProps {
  data: any[];
  mode: 'marker' | 'cluster' | 'heatmap';
  apiKey: string;
  onMarkerClick?: (request: any) => void;
}

const mapContainerStyle = {
  width: '100%',
  height: '100%',
  minHeight: '500px'
};

const defaultCenter = {
  lat: 13.7563,
  lng: 100.5018
};

const LIBRARIES: ("visualization")[] = ["visualization"];

const OverviewMap: React.FC<OverviewMapProps> = ({ data, mode, apiKey, onMarkerClick }) => {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: apiKey,
    libraries: LIBRARIES
  });

  const [selectedMarker, setSelectedMarker] = React.useState<any>(null);
  const mapRef = useRef<google.maps.Map | null>(null);
  const lastLatestId = useRef<any>(null);

  const validPoints = useMemo(() => 
    data.filter(item => item && item.latitude && item.longitude)
      .map(item => ({
        ...item,
        lat: parseFloat(item.latitude),
        lng: parseFloat(item.longitude)
      }))
      .filter(item => !isNaN(item.lat) && !isNaN(item.lng))
  , [data]);

  const initialCenter = useMemo(() => {
    if (validPoints.length > 0) {
      return { lat: validPoints[0].lat, lng: validPoints[0].lng };
    }
    return defaultCenter;
  }, [validPoints]);

  const heatmapData = useMemo(() => {
    if (!isLoaded || mode !== 'heatmap') return [];
    return validPoints.map(p => new window.google.maps.LatLng(p.lat, p.lng));
  }, [validPoints, isLoaded, mode]);

  useEffect(() => {
    if (validPoints.length > 0 && mapRef.current) {
      const latestId = validPoints[0].req_id;
      if (latestId !== lastLatestId.current) {
        if (validPoints.length === 1) {
          mapRef.current.setCenter({ lat: validPoints[0].lat, lng: validPoints[0].lng });
          mapRef.current.setZoom(16);
        } else {
          mapRef.current.panTo({ lat: validPoints[0].lat, lng: validPoints[0].lng });
        }
        lastLatestId.current = latestId;
      }
    }
  }, [validPoints]);

  const handleMapLoad = useCallback((map: google.maps.Map) => {
    mapRef.current = map;
    if (validPoints.length > 0) {
      if (validPoints.length === 1) {
        map.setCenter({ lat: validPoints[0].lat, lng: validPoints[0].lng });
        map.setZoom(16);
      } else {
        map.setCenter({ lat: validPoints[0].lat, lng: validPoints[0].lng });
        map.setZoom(12);
      }
      lastLatestId.current = validPoints[0].req_id;
    }
  }, [validPoints]);

  const getStatusColor = (status: string | number) => {
    let id: number;
    if (typeof status === 'number') {
      id = status;
    } else {
      switch (status) {
        case 'รอรับเรื่อง': id = 1; break;
        case 'รอตรวจสอบ': id = 2; break;
        case 'กำลังดำเนินการ': id = 3; break;
        case 'รอตรวจรับงาน': id = 4; break;
        case 'เสร็จสิ้น': id = 5; break;
        case 'แก้ไข': id = 6; break;
        case 'ยกเลิก': id = 7; break;
        default: id = 0; break;
      }
    }
    switch (id) {
      case 1: return '#f59e0b'; // Amber (รอรับเรื่อง)
      case 2: return '#f97316'; // Orange (รอตรวจสอบ)
      case 3: return '#3b82f6'; // Blue (กำลังดำเนินการ)
      case 4: return '#8b5cf6'; // Purple (รอตรวจรับงาน)
      case 5: return '#22c55e'; // Green (เสร็จสิ้น)
      case 6: return '#d97706'; // Dark Amber (แก้ไข)
      case 7: return '#ef4444'; // Red (ยกเลิก)
      default: return '#f59e0b';
    }
  };

  const renderMarker = useCallback((item: any, clusterer?: any) => {
    if (!isLoaded || !window.google?.maps?.SymbolPath) return null;
    
    return (
      <MarkerF
        key={item.req_id}
        position={{ lat: item.lat, lng: item.lng }}
        clusterer={clusterer}
        onClick={() => {
          setSelectedMarker(item);
          if (onMarkerClick) onMarkerClick(item);
        }}
        icon={{
          path: window.google.maps.SymbolPath.CIRCLE,
          fillColor: getStatusColor(item.req_st_id || item.req_st_name || item.status),
          fillOpacity: 1,
          strokeWeight: 2,
          strokeColor: '#FFFFFF',
          scale: 7,
        }}
      />
    );
  }, [onMarkerClick, isLoaded]);

  const mapOptions = useMemo(() => ({
    disableDefaultUI: false,
    zoomControl: true,
    cameraControl: false,
    mapTypeControl: false,
    streetViewControl: false,
    fullscreenControl: true,
    styles: [
      {
        "featureType": "poi",
        "stylers": [{ "visibility": "off" }]
      }
    ]
  }), []);

  if (!apiKey) return <div className="w-full h-full flex items-center justify-center bg-amber-50 text-amber-500 font-bold p-8 text-center rounded-3xl border-2 border-dashed border-amber-200">
    <div className="flex flex-col items-center">
      <i className="fa-solid fa-key text-3xl mb-3"></i>
      <p>ไม่พบ Google Maps API Key</p>
      <p className="text-[10px] font-normal mt-1 opacity-70 uppercase tracking-widest">Please check your configuration</p>
    </div>
  </div>;

  if (!isLoaded) return <div className="w-full h-full flex items-center justify-center bg-gray-50 text-gray-400 font-bold">กำลังโหลดแผนที่...</div>;

  return (
    <div className="w-full h-full rounded-3xl overflow-hidden shadow-inner border border-gray-200 relative z-0">
      <GoogleMap
        mapContainerStyle={mapContainerStyle}
        center={initialCenter}
        zoom={validPoints.length === 1 ? 16 : 12}
        options={mapOptions}
        onLoad={handleMapLoad}
      >
        {mode === 'heatmap' && heatmapData.length > 0 && (
          <HeatmapLayerF 
            data={heatmapData}
            options={{
              radius: 40,
              opacity: 0.8
            }}
          />
        )}

        {mode === 'marker' && (
          <React.Fragment key="marker-layer">
            {validPoints.map(item => renderMarker(item))}
          </React.Fragment>
        )}

        {mode === 'cluster' && (
          <MarkerClusterer 
            key="cluster-layer"
            onUnmount={(clusterer) => {
              if (clusterer) clusterer.clearMarkers();
            }}
          >
            {(clusterer) => (
              <React.Fragment>
                {validPoints.map(item => renderMarker(item, clusterer))}
              </React.Fragment>
            )}
          </MarkerClusterer>
        )}

        {selectedMarker && (
          <InfoWindowF
            position={{ lat: selectedMarker.lat, lng: selectedMarker.lng }}
            onCloseClick={() => setSelectedMarker(null)}
          >
            <div className="p-1 min-w-[150px]">
              <p className="font-bold text-blue-600 mb-1">{selectedMarker.topic_name || selectedMarker.topic}</p>
              <p className="text-xs text-gray-600 mb-2">{selectedMarker.location}</p>
              <div className="flex justify-between items-center">
                <span className={`text-[10px] px-2 py-0.5 rounded-full text-white font-bold`} style={{ backgroundColor: getStatusColor(selectedMarker.req_st_name || selectedMarker.status) }}>
                  {selectedMarker.req_st_name || selectedMarker.status}
                </span>
                <span className="text-[9px] text-gray-400 font-bold whitespace-nowrap">ID : {selectedMarker.req_id}</span>
              </div>
            </div>
          </InfoWindowF>
        )}
      </GoogleMap>
    </div>
  );
};

export default React.memo(OverviewMap);
