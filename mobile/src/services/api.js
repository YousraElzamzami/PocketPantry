// Backend URL - Your Mac's IP address
// Make sure backend is running with: uvicorn main:app --reload --host 0.0.0.0
const API_URL = 'http://10.3.58.88:8000';

export const fetchRecipes = async (query = 'pasta', maxFat = 25, number = 10) => {
  const url = `${API_URL}/recipes/search?query=${query}&maxFat=${maxFat}&number=${number}`;
  
  console.log('=== FETCH START ===');
  console.log('URL:', url);
  console.log('Time:', new Date().toISOString());
  
  try {
    const startTime = Date.now();
    
    const response = await fetch(url, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
    });
    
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