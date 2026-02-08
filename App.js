import React, { useState, useEffect, useRef } from 'react';
import {
  StyleSheet,
  Text,
  View,
  Animated,
  Dimensions,
  SafeAreaView,
  StatusBar,
  Platform,
} from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const MAP_ASPECT_RATIO = 0.5; // World map is roughly 2:1
const MAP_WIDTH = Math.min(SCREEN_WIDTH - 40, 600);
const MAP_HEIGHT = MAP_WIDTH * MAP_ASPECT_RATIO;

// Simple world map using box representation with continents
const WorldMap = ({ issPosition }) => {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    const pulse = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.3,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ])
    );
    pulse.start();
    return () => pulse.stop();
  }, []);

  // Convert lat/long to percentage position on map
  // Longitude: -180 to 180 -> 0% to 100%
  // Latitude: 90 to -90 -> 0% to 100%
  const x = ((issPosition.longitude + 180) / 360) * 100;
  const y = ((90 - issPosition.latitude) / 180) * 100;

  return (
    <View style={styles.mapContainer}>
      {/* Ocean background */}
      <View style={styles.map}>
        {/* Grid lines */}
        {[...Array(7)].map((_, i) => (
          <View
            key={`h${i}`}
            style={[
              styles.gridLine,
              styles.horizontalLine,
              { top: `${(i + 1) * 12.5}%` },
            ]}
          />
        ))}
        {[...Array(11)].map((_, i) => (
          <View
            key={`v${i}`}
            style={[
              styles.gridLine,
              styles.verticalLine,
              { left: `${(i + 1) * 8.33}%` },
            ]}
          />
        ))}
        
        {/* Simplified continent shapes */}
        {/* North America */}
        <View style={[styles.continent, { top: '15%', left: '10%', width: '18%', height: '25%', borderRadius: 20 }]} />
        {/* South America */}
        <View style={[styles.continent, { top: '45%', left: '20%', width: '10%', height: '30%', borderRadius: 15 }]} />
        {/* Europe */}
        <View style={[styles.continent, { top: '15%', left: '45%', width: '12%', height: '15%', borderRadius: 10 }]} />
        {/* Africa */}
        <View style={[styles.continent, { top: '30%', left: '45%', width: '14%', height: '30%', borderRadius: 15 }]} />
        {/* Asia */}
        <View style={[styles.continent, { top: '10%', left: '55%', width: '30%', height: '30%', borderRadius: 20 }]} />
        {/* Australia */}
        <View style={[styles.continent, { top: '55%', left: '78%', width: '12%', height: '15%', borderRadius: 10 }]} />

        {/* ISS Position */}
        <Animated.View
          style={[
            styles.issMarker,
            {
              left: `${x}%`,
              top: `${y}%`,
              transform: [{ scale: pulseAnim }],
            },
          ]}
        >
          <View style={styles.issDot} />
        </Animated.View>
        
        {/* Glow effect */}
        <View
          style={[
            styles.issGlow,
            {
              left: `${x}%`,
              top: `${y}%`,
            },
          ]}
        />
      </View>
      
      {/* Equator label */}
      <Text style={styles.equatorLabel}>Equator</Text>
    </View>
  );
};

export default function App() {
  const [issPosition, setIssPosition] = useState({ latitude: 0, longitude: 0 });
  const [astronauts, setAstronauts] = useState({ number: 0, people: [] });
  const [lastUpdated, setLastUpdated] = useState(null);
  const [error, setError] = useState(null);
  const [velocity] = useState('27,576 km/h'); // ISS travels at roughly this speed

  const fetchISSPosition = async () => {
    try {
      const response = await fetch('http://api.open-notify.org/iss-now.json');
      const data = await response.json();
      
      if (data.message === 'success') {
        setIssPosition({
          latitude: parseFloat(data.iss_position.latitude),
          longitude: parseFloat(data.iss_position.longitude),
        });
        setLastUpdated(new Date());
        setError(null);
      }
    } catch (e) {
      // Try HTTPS as fallback (some browsers block mixed content)
      try {
        const response = await fetch('https://api.open-notify.org/iss-now.json');
        const data = await response.json();
        
        if (data.message === 'success') {
          setIssPosition({
            latitude: parseFloat(data.iss_position.latitude),
            longitude: parseFloat(data.iss_position.longitude),
          });
          setLastUpdated(new Date());
          setError(null);
        }
      } catch (e2) {
        setError('Unable to fetch ISS position');
      }
    }
  };

  const fetchAstronauts = async () => {
    try {
      const response = await fetch('http://api.open-notify.org/astros.json');
      const data = await response.json();
      
      if (data.message === 'success') {
        setAstronauts({
          number: data.number,
          people: data.people,
        });
      }
    } catch (e) {
      try {
        const response = await fetch('https://api.open-notify.org/astros.json');
        const data = await response.json();
        
        if (data.message === 'success') {
          setAstronauts({
            number: data.number,
            people: data.people,
          });
        }
      } catch (e2) {
        console.log('Could not fetch astronaut data');
      }
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchISSPosition();
    fetchAstronauts();

    // Refresh position every 5 seconds
    const positionInterval = setInterval(fetchISSPosition, 5000);
    
    // Refresh astronaut count every 5 minutes (doesn't change often)
    const astronautInterval = setInterval(fetchAstronauts, 300000);

    return () => {
      clearInterval(positionInterval);
      clearInterval(astronautInterval);
    };
  }, []);

  const formatCoordinate = (value, isLatitude) => {
    const direction = isLatitude
      ? value >= 0 ? 'N' : 'S'
      : value >= 0 ? 'E' : 'W';
    return `${Math.abs(value).toFixed(4)}° ${direction}`;
  };

  const issOnStation = astronauts.people.filter(p => p.craft === 'ISS').length;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>🛰️ ISS Tracker</Text>
        <Text style={styles.subtitle}>International Space Station</Text>
      </View>

      {/* Map */}
      <WorldMap issPosition={issPosition} />

      {/* Position Data */}
      <View style={styles.dataContainer}>
        <View style={styles.dataCard}>
          <Text style={styles.dataLabel}>LATITUDE</Text>
          <Text style={styles.dataValue}>
            {formatCoordinate(issPosition.latitude, true)}
          </Text>
        </View>
        
        <View style={styles.dataCard}>
          <Text style={styles.dataLabel}>LONGITUDE</Text>
          <Text style={styles.dataValue}>
            {formatCoordinate(issPosition.longitude, false)}
          </Text>
        </View>
      </View>

      {/* Stats Row */}
      <View style={styles.statsRow}>
        <View style={styles.statItem}>
          <Text style={styles.statValue}>🚀 {velocity}</Text>
          <Text style={styles.statLabel}>Orbital Velocity</Text>
        </View>
        
        <View style={styles.statDivider} />
        
        <View style={styles.statItem}>
          <Text style={styles.statValue}>~408 km</Text>
          <Text style={styles.statLabel}>Altitude</Text>
        </View>
      </View>

      {/* Astronauts */}
      <View style={styles.astronautCard}>
        <View style={styles.astronautHeader}>
          <Text style={styles.astronautEmoji}>👨‍🚀</Text>
          <View>
            <Text style={styles.astronautTitle}>
              {astronauts.number} Humans in Space
            </Text>
            <Text style={styles.astronautSubtitle}>
              {issOnStation} aboard the ISS
            </Text>
          </View>
        </View>
      </View>

      {/* Footer */}
      <View style={styles.footer}>
        {error ? (
          <Text style={styles.errorText}>⚠️ {error}</Text>
        ) : (
          <Text style={styles.updateText}>
            🔄 Updates every 5 seconds
            {lastUpdated && ` • Last: ${lastUpdated.toLocaleTimeString()}`}
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0a0a1a',
  },
  header: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#fff',
  },
  subtitle: {
    fontSize: 14,
    color: '#888',
    marginTop: 4,
  },
  mapContainer: {
    alignItems: 'center',
    marginVertical: 10,
  },
  map: {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    backgroundColor: '#1a3a5c',
    borderRadius: 12,
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 2,
    borderColor: '#2a4a6c',
  },
  gridLine: {
    position: 'absolute',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  horizontalLine: {
    left: 0,
    right: 0,
    height: 1,
  },
  verticalLine: {
    top: 0,
    bottom: 0,
    width: 1,
  },
  continent: {
    position: 'absolute',
    backgroundColor: '#2d5a3d',
    opacity: 0.7,
  },
  issMarker: {
    position: 'absolute',
    marginLeft: -8,
    marginTop: -8,
    width: 16,
    height: 16,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  issDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: '#ff4444',
    borderWidth: 2,
    borderColor: '#fff',
  },
  issGlow: {
    position: 'absolute',
    marginLeft: -15,
    marginTop: -15,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255, 68, 68, 0.3)',
    zIndex: 5,
  },
  equatorLabel: {
    position: 'absolute',
    right: 25,
    top: MAP_HEIGHT / 2 + 5,
    color: 'rgba(255, 255, 255, 0.3)',
    fontSize: 10,
  },
  dataContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 20,
    marginVertical: 15,
    paddingHorizontal: 20,
  },
  dataCard: {
    flex: 1,
    maxWidth: 180,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 15,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  dataLabel: {
    fontSize: 11,
    color: '#888',
    fontWeight: '600',
    letterSpacing: 1,
    marginBottom: 5,
  },
  dataValue: {
    fontSize: 18,
    color: '#4fc3f7',
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 10,
    paddingHorizontal: 20,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
  },
  statValue: {
    fontSize: 16,
    color: '#fff',
    fontWeight: '600',
  },
  statLabel: {
    fontSize: 11,
    color: '#666',
    marginTop: 4,
  },
  statDivider: {
    width: 1,
    height: 30,
    backgroundColor: '#333',
    marginHorizontal: 20,
  },
  astronautCard: {
    marginHorizontal: 20,
    marginVertical: 15,
    backgroundColor: '#1a1a2e',
    borderRadius: 12,
    padding: 15,
    borderWidth: 1,
    borderColor: '#2a2a4e',
  },
  astronautHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  astronautEmoji: {
    fontSize: 36,
    marginRight: 15,
  },
  astronautTitle: {
    fontSize: 18,
    color: '#fff',
    fontWeight: 'bold',
  },
  astronautSubtitle: {
    fontSize: 13,
    color: '#888',
    marginTop: 2,
  },
  footer: {
    position: 'absolute',
    bottom: 30,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  updateText: {
    fontSize: 12,
    color: '#555',
  },
  errorText: {
    fontSize: 12,
    color: '#ff6b6b',
  },
});
