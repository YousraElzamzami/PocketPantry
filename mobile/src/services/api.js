/**
 * ⚠️ IMPORTANT: This is the ONLY place you need to change the API URL! DON'T CHANGE ANYWHERE ELSE PLZ!!
 * 
 * To find your Mac's IP address:
 *   ipconfig getifaddr en0
 * 
 * Make sure backend is running with:
 *   uvicorn main:app --reload --host 0.0.0.0 --port 8000
 * 
 * Your phone and Mac must be on the same WiFi network!
 */
<<<<<<< feature/reciept
export const API_URL = "http://10.3.62.41:8000";
=======
export const API_URL = "http://10.3.41.37:8000";
>>>>>>> main

// For local development reference:
// - iOS Simulator: use "http://localhost:8000"
// - Physical device/Android emulator: use your Mac's IP address

export const testConnection = async () => {
  const url = `${API_URL}/recipes/test`;
  console.log('Testing connection to:', url);
  
  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 5000); // 5 second timeout for test
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    
    const data = await response.json();
    console.log('Test successful! Data:', data);
    return data;
  } catch (error) {
    console.log('Test failed:', error.message);
    throw error;
  }
};

export const fetchRecipes = async (query = 'pasta', maxFat = 25, number = 10) => {
  const url = `${API_URL}/recipes/search?query=${query}&maxFat=${maxFat}&number=${number}`;
  
  console.log('=== FETCH START ===');
  console.log('URL:', url);
  console.log('Time:', new Date().toISOString());
  
  try {
    const startTime = Date.now();
    
    // Create an AbortController to handle timeout
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      signal: controller.signal,
    });
    
    // Clear timeout if request succeeds
    clearTimeout(timeoutId);
    
    const elapsed = Date.now() - startTime;
    console.log(`Response received in ${elapsed}ms`);
    console.log('Status:', response.status);
    console.log('OK:', response.ok);
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    console.log('Data received:', JSON.stringify(data).substring(0, 100));
    console.log('=== FETCH SUCCESS ===');
    
    return data;
  } catch (error) {
    console.log('=== FETCH ERROR ===');
    console.log('Error type:', error.name);
    console.log('Error message:', error.message);
    console.log('Full error:', error);
    throw error;
  }
};