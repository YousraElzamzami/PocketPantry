import React, { useState } from 'react';
import {
    View,
    Text,
    TextInput,
    TouchableOpacity,
    FlatList,
    StyleSheet,
    ActivityIndicator,
    SafeAreaView,
    KeyboardAvoidingView,
    Platform,
    TouchableWithoutFeedback,
    Keyboard,
    Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/contexts/AuthContext';
import { API_URL } from '../src/services/api';
import { ChevronLeft } from 'lucide-react-native';

interface Recipe {
    id: number;
    title: string;
    image?: string;
    readyInMinutes?: number;
    servings?: number;
    summary?: string;
}

export default function SearchScreen() {
    const [query, setQuery] = useState('');
    const [results, setResults] = useState<Recipe[]>([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const router = useRouter();
    const { user } = useAuth();
    const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

    const categories = [
        { name: 'Asian', emoji: '🍜' },
        { name: 'Italian', emoji: '🍝' },
        { name: 'Mexican', emoji: '🌮' },
        { name: 'Dessert', emoji: '🍰' },
        { name: 'Healthy', emoji: '🥗' },
        { name: 'Quick', emoji: '⚡' },
    ];

    const searchRecipes = async () => {
        if (!query.trim()) {
            setError('Please enter a search term');
            return;
        }

        setLoading(true);
        setError('');

        try {
            console.log('🔍 Searching recipes for:', query);

            const response = await fetch(
                `${API_URL}/recipes/search?query=${encodeURIComponent(query)}&number=10`
            );

            if (!response.ok) {
                throw new Error(`Search failed: ${response.statusText}`);
            }

            const data = await response.json();
            console.log('📦 Search results:', data);

            setResults(data.results || []);
            console.log(`✅ Found ${data.results?.length || 0} recipes`);
        } catch (err: any) {
            console.error('❌ Search error:', err);
            setError(err.message || 'Search failed');
        } finally {
            setLoading(false);
        }
    };

    const handleRecipePress = (recipeId: number) => {
        router.push(`/recipe-card?recipeId=${recipeId}`);
    };

    const renderRecipe = ({ item }: { item: Recipe }) => (
        <TouchableOpacity
            style={styles.recipeItem}
            onPress={() => handleRecipePress(item.id)}
        >
            {item.image && (
                <Image source={{ uri: item.image }} style={styles.recipeImage} />
            )}
            <View style={styles.recipeInfo}>
                <Text style={styles.recipeTitle}>{item.title}</Text>
                {item.readyInMinutes && (
                    <Text style={styles.recipeTime}>⏱️ {item.readyInMinutes} min</Text>
                )}
            </View>
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.container}>
            <KeyboardAvoidingView
                behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                style={styles.flex}
            >
                <TouchableWithoutFeedback onPress={Keyboard.dismiss}>
                    <View style={styles.flex}>
                        {/* Header */}
                        <View style={styles.header}>
                            <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
                                <ChevronLeft color="#059669" size={24} />
                            </TouchableOpacity>
                            <Text style={styles.headerTitle}>Search Recipes</Text>
                            <View style={{ width: 24 }} />
                        </View>

                        {/* Category Bubbles */}
                        <View style={styles.categoriesContainer}>
                            {categories.map((category) => (
                                <TouchableOpacity
                                    key={category.name}
                                    style={[
                                        styles.categoryBubble,
                                        selectedCategory === category.name && styles.categoryBubbleActive,
                                    ]}
                                    onPress={() => {
                                        setSelectedCategory(selectedCategory === category.name ? null : category.name);
                                        setQuery(selectedCategory === category.name ? '' : category.name);
                                    }}
                                >
                                    <Text style={styles.categoryEmoji}>{category.emoji}</Text>
                                    <Text style={[
                                        styles.categoryText,
                                        selectedCategory === category.name && styles.categoryTextActive,
                                    ]}>{category.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        {/* Search Input */}
                        <View style={styles.searchContainer}>
                            <TextInput
                                style={styles.searchInput}
                                placeholder="Search for recipes..."
                                value={query}
                                onChangeText={setQuery}
                                onSubmitEditing={searchRecipes}
                                returnKeyType="search"
                            />
                            <TouchableOpacity style={styles.searchButton} onPress={searchRecipes}>
                                <Text style={styles.searchButtonText}>🔍</Text>
                            </TouchableOpacity>
                        </View>

                        {/* Error Message */}
                        {error && (
                            <View style={styles.errorContainer}>
                                <Text style={styles.errorText}>⚠️ {error}</Text>
                            </View>
                        )}

                        {/* Loading */}
                        {loading && (
                            <View style={styles.loadingContainer}>
                                <ActivityIndicator size="large" color="#4CAF50" />
                                <Text style={styles.loadingText}>Searching...</Text>
                            </View>
                        )}

                        {/* Dietary Notice */}
                        {!loading && results.length > 0 && (
                            <View style={styles.noticeContainer}>
                                <Text style={styles.noticeIcon}>⚠️</Text>
                                <Text style={styles.noticeText}>
                                    Search results don't filter for your dietary restrictions or allergies. Please check ingredients before cooking.
                                </Text>
                            </View>
                        )}


                        {/* Results */}
                        {!loading && (
                            <FlatList
                                data={results}
                                renderItem={renderRecipe}
                                keyExtractor={(item) => item.id.toString()}
                                style={styles.resultsList}
                                ListEmptyComponent={
                                    <View style={styles.emptyContainer}>
                                        <Text style={styles.emptyText}>
                                            {query ? 'No recipes found' : 'Enter a search term to find recipes'}
                                        </Text>
                                    </View>
                                }
                            />
                        )}
                    </View>
                </TouchableWithoutFeedback>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    flex: {
        flex: 1,
    },
    container: {
        flex: 1,
        backgroundColor: '#f5f5f5',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: 20,
        paddingBottom: 10,
        backgroundColor: '#fff',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    backButton: {
        padding: 4,
    },
    headerTitle: {
        fontSize: 24,
        fontWeight: 'bold',
        color: '#333',
    },
    categoriesContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        padding: 15,
        backgroundColor: '#fff',
        gap: 10,
    },
    categoryBubble: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 20,
        backgroundColor: '#F0F0F0',
        borderWidth: 1,
        borderColor: '#E0E0E0',
        gap: 6,
    },
    categoryBubbleActive: {
        backgroundColor: '#059669',
        borderColor: '#059669',
    },
    categoryEmoji: {
        fontSize: 16,
    },
    categoryText: {
        fontSize: 14,
        fontWeight: '600',
        color: '#666',
    },
    categoryTextActive: {
        color: '#FFFFFF',
    },
    searchContainer: {
        flexDirection: 'row',
        padding: 15,
        backgroundColor: '#fff',
        marginBottom: 10,
    },
    searchInput: {
        flex: 1,
        height: 50,
        backgroundColor: '#f0f0f0',
        borderRadius: 25,
        paddingHorizontal: 20,
        fontSize: 16,
        marginRight: 10,
    },
    searchButton: {
        width: 50,
        height: 50,
        backgroundColor: '#4CAF50',
        borderRadius: 25,
        justifyContent: 'center',
        alignItems: 'center',
    },
    searchButtonText: {
        fontSize: 20,
    },
    errorContainer: {
        margin: 15,
        padding: 15,
        backgroundColor: '#ffebee',
        borderRadius: 8,
    },
    errorText: {
        color: '#c62828',
        textAlign: 'center',
    },
    loadingContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
    },
    loadingText: {
        marginTop: 10,
        fontSize: 16,
        color: '#666',
    },
    resultsList: {
        flex: 1,
        paddingHorizontal: 15,
    },
    recipeItem: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        borderRadius: 12,
        marginBottom: 15,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 0.1,
        shadowRadius: 4,
        elevation: 3,
    },
    recipeImage: {
        width: 100,
        height: 100,
        backgroundColor: '#e0e0e0',
    },
    recipeInfo: {
        flex: 1,
        padding: 15,
    },
    recipeTitle: {
        fontSize: 16,
        fontWeight: '600',
        color: '#333',
        marginBottom: 8,
    },
    recipeTime: {
        fontSize: 14,
        color: '#666',
    },
    emptyContainer: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        paddingTop: 50,
    },
    emptyText: {
        fontSize: 16,
        color: '#999',
        textAlign: 'center',
    },

    noticeContainer: {
        margin: 15,
        padding: 15,
        backgroundColor: '#fff3cd',
        borderRadius: 8,
        flexDirection: 'row',
        alignItems: 'center',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 1 },
        shadowOpacity: 0.1,
        shadowRadius: 2,
        elevation: 2,
    },
    noticeIcon: {
        fontSize: 16,
        marginRight: 10,
    },
    noticeText: {
        flex: 1,
        fontSize: 14,
        color: '#856404',
        lineHeight: 20,
    },
});
