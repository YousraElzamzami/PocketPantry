// Demo 4 - Yousra Elzamzami 
// I contributed to this file by myself. 
 
import React, { useEffect, useState } from 'react';
import {
    View,
    Text,
    StyleSheet,
    TouchableOpacity,
    TextInput,
    ScrollView,
    Image,
    ActivityIndicator,
    RefreshControl,
    Alert,
    Platform
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Camera, Plus } from 'lucide-react-native';
import { useAuth } from '../src/contexts/AuthContext';
import BottomNav from '../src/components/BottomNav';
import { useRouter, useFocusEffect } from 'expo-router';
import AddItemModal from '../src/components/AddItemModal';
import EditItemModal from '../src/components/EditItemModal';
import { Swipeable } from 'react-native-gesture-handler';
import { API_URL } from '../src/services/api';

export default function PantryScreen() {
    const { user, token } = useAuth();
    const [aiEnabled, setAiEnabled] = useState(true);
    const router = useRouter();

    const [pantry, setPantry] = useState([]);
    const [search, setSearch] = useState('');
    const [filter, setFilter] = useState('All');
    const handleCategoryPress = (category: string) => {
  setFilter(prev => (prev === category ? 'All' : category));
};
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [isModalVisible, setIsModalVisible] = useState(false);
    const [editingItem, setEditingItem] = useState(null);

    useEffect(() => {
        (async () => {
            try {
                if (!token) return;

                const res = await fetch(`${API_URL}/user/settings/ai-expiration`, {
                    headers: { Authorization: `Bearer ${token}` },
                });

                if (!res.ok) return;

                const data = await res.json();
                setAiEnabled(Boolean(data.ai_enabled));
            } catch (e) { }
        })();
    }, [token]);


    const loadPantry = async () => {
        try {
            const res = await fetch(`${API_URL}/pantry/user/${user.user_id}`);
            const data = await res.json();

            const mapped = data.items.map((item: any) => ({
                id: item.pantry_item_id,
                name: item.name,
                category: item.category ?? "Other",
                expiration_date: item.expiration_date,
                daysLeft: Math.ceil(
                    (new Date(item.expiration_date).getTime() - new Date().getTime()) /
                    (1000 * 60 * 60 * 24)
                ),
                image_url: item.image_url || null
            }));

            setPantry(mapped);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    };

    useEffect(() => {
        loadPantry();
    }, []);

    useFocusEffect(
        React.useCallback(() => {
            setLoading(true);
            loadPantry();
        }, [])
    );

    const onRefresh = () => {
        setRefreshing(true);
        loadPantry();
    };

    const handleAddItem = async (newItem: any) => {
        try {
            const res = await fetch(`${API_URL}/pantry/add`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    user_id: user?.user_id,
                    item_name: newItem.name,
                    expiration_date: newItem.expirationDate,
                    category: newItem.category
                }),
            });

            const data = await res.json();

            if (res.ok) {
                setIsModalVisible(false);
                await loadPantry();
            } else {
                Alert.alert("Error", "Backend rejected the item.");
            }
        } catch (err) {
            Alert.alert("Network Error", "Is your backend running?");
        }
    };

    const handleDelete = (id: number) => {
        Alert.alert("Delete item?", "This cannot be undone.", [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: async () => {
                    try {
                        await fetch(`${API_URL}/pantry/${id}`, { method: "DELETE" });
                        setPantry(prev => prev.filter(item => item.id !== id));
                    } catch (err) {
                        Alert.alert("Error", "Could not delete item.");
                    }
                }
            }
        ]);
    };

    const handleSaveEdit = async ({ name, expiration, category }) => {
        try {
            await fetch(`${API_URL}/pantry/${editingItem.id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    item_name: name,
                    expiration_date: expiration,
                    category: category
                }),
            });

            await loadPantry();
        } catch (err) {
            Alert.alert("Error", "Could not save changes.");
        }

        setEditingItem(null);
    };

    const filtered = pantry
        .filter(item =>
            item.name.toLowerCase().includes(search.toLowerCase())
        )
        .filter(item =>
            filter === 'All' ? true : item.category === filter
        )
        .sort((a, b) => a.daysLeft - b.daysLeft);

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.topBarWrapper}>
                <View style={styles.topRow}>
                    <TouchableOpacity
                        style={styles.iconButton}
                        onPress={() => router.push('/scanner')} >
                        <Camera color="#059669" size={22} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={styles.iconButton}
                        onPress={() => setIsModalVisible(true)}
                    >
                        <Plus color="#059669" size={22} />
                    </TouchableOpacity>

                    <TextInput
                        style={styles.searchInputRow}
                        placeholder="Search pantry..."
                        value={search}
                        onChangeText={setSearch}
                    />
                </View>

                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    style={{ marginBottom: 8 }}
                    contentContainerStyle={styles.filterRow}
                >
                    {['All', 'Dairy', 'Produce', 'Meat', 'Seafood', 'Grains', 'Pantry Staples', 'Snacks', 'Beverages', 'Frozen', 'Other'].map(cat => (
                        <TouchableOpacity
                            key={cat}
                            style={[
                                styles.filterChip,
                                filter === cat && styles.filterChipActive
                            ]}
                            onPress={() => handleCategoryPress(cat)}
                        >
                            <Text
                                style={[
                                    styles.filterText,
                                    filter === cat && styles.filterTextActive
                                ]}
                            >
                                {cat}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

            </View>

            {loading ? (
                <ActivityIndicator size="large" color="#059669" style={{ marginTop: 40 }} />
            ) : (
                <ScrollView
                    style={styles.scroll}
                    showsVerticalScrollIndicator={false}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
                    }
                >
                    {filtered.map(item => (
                        <Swipeable
                            key={item.id}
                            renderRightActions={() => (
                                <TouchableOpacity
                                    onPress={() => handleDelete(item.id)}
                                    style={styles.deleteSwipe}
                                >
                                    <Text style={styles.deleteText}>Delete</Text>
                                </TouchableOpacity>
                            )}
                        >
                            <TouchableOpacity onPress={() => setEditingItem(item)}>
                                <View style={styles.itemCard}>
                                    {item.image_url ? (
                                        <Image source={{ uri: item.image_url }} style={styles.itemImage} />
                                    ) : (
                                        <View style={styles.imagePlaceholder}>
                                            <Text style={styles.noImageText}>No Image</Text>
                                        </View>
                                    )}

                                    <View style={styles.leftSide}>
                                        <View
                                            style={[
                                                styles.dot,
                                                item.daysLeft <= 2
                                                    ? styles.dotRed
                                                    : item.daysLeft <= 7
                                                        ? styles.dotOrange
                                                        : styles.dotGreen
                                            ]}
                                        />
                                        <View>
                                            <Text style={styles.itemName}>{item.name}</Text>
                                            <Text style={styles.itemCategory}>{item.category}</Text>
                                        </View>
                                    </View>

                                    <Text
                                        style={[
                                            styles.daysLeft,
                                            item.daysLeft <= 2
                                                ? styles.daysRed
                                                : item.daysLeft <= 7
                                                    ? styles.daysOrange
                                                    : styles.daysGreen
                                        ]}
                                    >
                                        {item.daysLeft} days
                                    </Text>
                                </View>
                            </TouchableOpacity>
                        </Swipeable>
                    ))}

                    <View style={{ height: 120 }} />
                </ScrollView>
            )}

            <AddItemModal
                visible={isModalVisible}
                onClose={() => setIsModalVisible(false)}
                onAddItem={handleAddItem}
                aiEnabled={aiEnabled}
                token={token}
            />

            <EditItemModal
                visible={!!editingItem}
                item={editingItem}
                onClose={() => setEditingItem(null)}
                onSave={handleSaveEdit}
                onDelete={async () => {
                    try {
                        await fetch(`${API_URL}/pantry/${editingItem.id}`, { method: "DELETE" });
                        setPantry(prev => prev.filter(i => i.id !== editingItem.id));
                    } catch (err) {
                        Alert.alert("Error", "Could not delete item.");
                    }
                    setEditingItem(null);
                }}

            />

            <BottomNav />
        </SafeAreaView>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: '#FFFFFF',
    },

    topBarWrapper: {
        paddingHorizontal: 20,
        paddingTop: 16,
        paddingBottom: 12,
        backgroundColor: '#FFFFFF'
    },

    topRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 10,
    },

    iconButton: {
        padding: 10,
        minWidth: 44,
        minHeight: 44,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: '#059669',
        borderRadius: 10,
        backgroundColor: '#FFFFFF',
    },

    searchInputRow: {
        flex: 1,
        borderWidth: 1,
        borderColor: '#D1D5DB',
        borderRadius: 10,
        paddingHorizontal: 14,
        paddingVertical: 10,
        backgroundColor: '#FFFFFF',
    },

    filterRow: {
        flexDirection: 'row',
        gap: 10,
        marginBottom: 8,
    },

    filterChip: {
        paddingVertical: 6,
        paddingHorizontal: 14,
        borderRadius: 20,
        backgroundColor: '#F3F4F6',
    },

    filterChipActive: {
        backgroundColor: '#05966920',
    },

    filterText: {
        color: '#4B5563',
        fontSize: 13,
    },

    filterTextActive: {
        color: '#059669',
        fontWeight: '600',
    },

    scroll: {
        flex: 1,
        paddingHorizontal: 20,
    },

    itemCard: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF',
        borderRadius: 12,
        padding: 16,
        marginBottom: 14,
        shadowColor: '#000',
        shadowOpacity: 0.05,
        shadowRadius: 2,
        elevation: 2,
    },

    itemImage: {
        width: 55,
        height: 55,
        borderRadius: 8,
        marginRight: 12,
        backgroundColor: '#E5E7EB',
    },

    imagePlaceholder: {
        width: 55,
        height: 55,
        borderRadius: 8,
        marginRight: 12,
        backgroundColor: '#E5E7EB',
        justifyContent: 'center',
        alignItems: 'center',
    },

    noImageText: {
        color: '#6B7280',
        fontSize: 11,
    },

    leftSide: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        flex: 1,
    },

    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },

    dotRed: { backgroundColor: '#EF4444' },
    dotOrange: { backgroundColor: '#F97316' },
    dotGreen: { backgroundColor: '#10B981' },

    itemName: {
        fontSize: 16,
        fontWeight: '600',
        color: '#1F2937',
    },

    itemCategory: {
        fontSize: 12,
        color: '#6B7280',
        marginTop: 2,
    },

    daysLeft: {
        fontSize: 14,
        fontWeight: 'bold',
    },

    daysRed: { color: '#DC2626' },
    daysOrange: { color: '#EA580C' },
    daysGreen: { color: '#059669' },

    deleteSwipe: {
        backgroundColor: '#EF4444',
        justifyContent: 'center',
        alignItems: 'flex-end',
        paddingHorizontal: 20,
        marginBottom: 14,
        borderRadius: 12,
    },

    deleteText: {
        color: '#FFFFFF',
        fontSize: 15,
        fontWeight: '600',
    },
});
