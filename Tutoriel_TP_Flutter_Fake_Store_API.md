# TP Flutter --- Consommer une API REST avec Fake Store API

## Tutoriel pratique pas à pas --- Mini-projet « Boutique »

**Module :** Programmation mobile Android avec Flutter --- Licence 3
Informatique\
**Sources pédagogiques :** TD « Consommer une API REST et gérer l'état »
et CM Android/Flutter.\
**API utilisée :** <https://fakestoreapi.com>\
**Stack :** Flutter, Dart, `http`, Provider, `go_router`,
`shared_preferences`, SQLite (`sqflite`) et `flutter_test`.

------------------------------------------------------------------------

## 1. Objectif du TP

Construire une application Android de mini-boutique capable de :

-   charger et afficher les produits d'une API REST ;
-   afficher le détail d'un produit ;
-   ajouter un produit avec une requête POST ;
-   rechercher et filtrer les produits ;
-   gérer les favoris et les conserver après redémarrage ;
-   mettre les produits en cache dans SQLite pour un accès hors ligne ;
-   afficher les états de chargement, erreur et données ;
-   tester les appels HTTP sans connexion Internet.

Le fil conducteur est celui du TD : **Écran → Modèle d'état → Dépôt →
Services**.

> **Attention :** Fake Store API est une API de démonstration. Les
> opérations POST, PUT et DELETE servent à tester les requêtes et
> peuvent renvoyer une réponse simulée sans persistance durable côté
> serveur. Ne pas considérer un ajout comme une donnée définitivement
> enregistrée sur le serveur.

## 2. Écrans attendus

  Écran       Route            Fonctionnalité
  ----------- ---------------- ---------------------------------
  Catalogue   `/`              Liste, recherche, actualisation
  Détail      `/produit/:id`   Informations et favori
  Ajout       `/ajout`         Formulaire et POST
  Favoris     `/favoris`       Produits favoris

Parcours : ouverture → chargement → affichage des produits →
détail/favoris/ajout → consultation des favoris même après redémarrage.

## 3. Préparer le projet

### 3.1 Vérifier l'environnement

``` bash
flutter --version
dart --version
flutter doctor -v
```

### 3.2 Créer l'application

``` bash
flutter create --org ci.uia.miage boutique_api
cd boutique_api
flutter run
```

### 3.3 Installer les dépendances

``` bash
flutter pub add http provider go_router shared_preferences sqflite path
```

  Paquet                 Utilité
  ---------------------- -----------------------------------
  `http`                 Requêtes REST
  `provider`             État partagé via `ChangeNotifier`
  `go_router`            Navigation par routes
  `shared_preferences`   Identifiants des favoris
  `sqflite`              Cache structuré SQLite
  `path`                 Construction du chemin de la base

### 3.4 Permission Internet Android

Dans `android/app/src/main/AndroidManifest.xml`, ajouter la permission
sous la balise `<manifest>` :

``` xml
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />

    <application
        android:label="boutique_api"
        android:name="${applicationName}"
        android:icon="@mipmap/ic_launcher">
        <!-- Configuration Flutter existante -->
    </application>
</manifest>
```

La permission doit être présente dans le manifeste principal pour
fonctionner aussi en release. Après l'ajout d'un plugin natif, arrêter
et relancer l'application : le hot reload ne suffit pas toujours.

## 4. Rappels indispensables du cours

### 4.1 Flutter : UI = f(état)

Flutter est déclaratif : l'interface est reconstruite à partir de
l'état. `build()` décrit l'écran et doit rester rapide, sans requête
réseau ni effet de bord.

``` dart
Widget build(BuildContext context) {
  if (chargement) {
    return const CircularProgressIndicator();
  }
  return Text('${produits.length} produits');
}
```

### 4.2 StatelessWidget et StatefulWidget

-   `StatelessWidget` : affichage déterminé par les paramètres reçus.
-   `StatefulWidget` : état local mutable, formulaire, contrôleur,
    onglet sélectionné.
-   Provider : état partagé entre plusieurs écrans, par exemple produits
    et favoris.

### 4.3 Cycle de vie

  Méthode         Rôle
  --------------- ---------------------------------------------
  `initState()`   Initialiser et lancer un chargement initial
  `build()`       Décrire l'interface
  `setState()`    Signaler un changement local
  `dispose()`     Libérer les contrôleurs et ressources

Après un `await`, vérifier que l'écran existe encore :

``` dart
final resultat = await operationAsynchrone();
if (!mounted) return;
setState(() => valeur = resultat);
```

### 4.4 Null safety et asynchronisme Dart

``` dart
String? categorie;                 // nullable
final nom = categorie ?? 'Toutes'; // valeur par défaut
final longueur = categorie?.length;
```

``` dart
Future<void> charger() async {
  final produits = await api.fetchAll();
  print(produits.length);
}
```

`Future` représente une valeur disponible plus tard. `await` attend le
résultat sans bloquer le fil graphique.

### 4.5 Méthodes HTTP

  Méthode   Rôle
  --------- -------------------------
  GET       Lire une ressource
  POST      Créer une ressource
  PUT       Remplacer une ressource
  PATCH     Modifier partiellement
  DELETE    Supprimer

Codes usuels : `200` succès, `201` créé, `400` requête incorrecte, `404`
introuvable, `500` erreur serveur. Toujours vérifier le `statusCode` et
fixer un `timeout`.

## 5. Explorer Fake Store API

Base URL : `https://fakestoreapi.com`

  Méthode   Endpoint                        Usage
  --------- ------------------------------- --------------------------
  GET       `/products`                     Tous les produits
  GET       `/products/1`                   Produit par identifiant
  GET       `/products/categories`          Catégories
  GET       `/products/category/jewelery`   Produits d'une catégorie
  POST      `/products`                     Tester la création
  PUT       `/products/1`                   Tester le remplacement
  PATCH     `/products/1`                   Tester la modification
  DELETE    `/products/1`                   Tester la suppression

Tester les endpoints :

``` bash
curl https://fakestoreapi.com/products
curl https://fakestoreapi.com/products/1
curl https://fakestoreapi.com/products/categories
```

Exemple POST :

``` bash
curl -X POST https://fakestoreapi.com/products \
  -H "Content-Type: application/json" \
  -d '{"title":"Sac étudiant","price":39.90,"description":"Sac de cours","image":"https://i.pravatar.cc","category":"electronics"}'
```

### 5.1 Comprendre le JSON

``` json
{
  "id": 1,
  "title": "Fjallraven Backpack",
  "price": 109.95,
  "description": "Your perfect pack for everyday use",
  "category": "men's clothing",
  "image": "https://fakestoreapi.com/img/81fPKd-2AYL._AC_SL1500_.jpg",
  "rating": {
    "rate": 3.9,
    "count": 120
  }
}
```

`rating` est un objet imbriqué. `jsonDecode` produit des
`Map<String, dynamic>` et des `List<dynamic>` : convertir rapidement ces
structures en objets Dart typés.

## 6. Architecture et arborescence

``` text
lib/
├── main.dart
├── app.dart
├── router/
│   └── app_router.dart
├── models/
│   └── product.dart
├── services/
│   ├── product_api.dart
│   ├── product_cache.dart
│   └── favorites_storage.dart
├── repositories/
│   └── product_repository.dart
├── providers/
│   ├── products_provider.dart
│   └── favorites_provider.dart
├── screens/
│   ├── product_list_screen.dart
│   ├── product_detail_screen.dart
│   ├── add_product_screen.dart
│   └── favorites_screen.dart
└── widgets/
    ├── product_card.dart
    ├── loading_view.dart
    └── error_view.dart

test/
├── product_model_test.dart
└── product_api_test.dart
```

Responsabilités :

-   **Model** : structure des données et conversion JSON/Dart ;
-   **Service** : communication avec API ou SQLite ;
-   **Repository** : sélection de la source réseau ou cache ;
-   **Provider** : état partagé et notifications ;
-   **Screen/Widget** : interface et actions utilisateur.

L'interface ne doit jamais connaître les URL de l'API.

## 7. Étape 1 --- Modèle Product

Créer `lib/models/product.dart` :

``` dart
class Product {
  const Product({
    required this.id,
    required this.title,
    required this.price,
    required this.description,
    required this.category,
    required this.image,
    required this.rate,
    required this.count,
  });

  final int? id;
  final String title;
  final double price;
  final String description;
  final String category;
  final String image;
  final double rate;
  final int count;

  factory Product.fromJson(Map<String, dynamic> json) {
    final rating = json['rating'] as Map<String, dynamic>?;

    return Product(
      id: json['id'] as int?,
      title: json['title'] as String? ?? '',
      price: (json['price'] as num? ?? 0).toDouble(),
      description: json['description'] as String? ?? '',
      category: json['category'] as String? ?? '',
      image: json['image'] as String? ?? '',
      rate: (rating?['rate'] as num? ?? 0).toDouble(),
      count: rating?['count'] as int? ?? 0,
    );
  }

  factory Product.fromRow(Map<String, Object?> row) {
    return Product(
      id: row['id'] as int?,
      title: row['title'] as String,
      price: (row['price'] as num).toDouble(),
      description: row['description'] as String,
      category: row['category'] as String,
      image: row['image'] as String,
      rate: (row['rate'] as num).toDouble(),
      count: row['count'] as int,
    );
  }

  Map<String, dynamic> toJson() => {
    'id': id,
    'title': title,
    'price': price,
    'description': description,
    'category': category,
    'image': image,
    'rating': {'rate': rate, 'count': count},
  };

  Map<String, Object?> toRow() => {
    'id': id,
    'title': title,
    'price': price,
    'description': description,
    'category': category,
    'image': image,
    'rate': rate,
    'count': count,
  };
}
```

`num` accepte les nombres entiers et décimaux. `toDouble()` normalise le
prix et la note.

## 8. Étape 2 --- Service HTTP ProductApi

Créer `lib/services/product_api.dart` :

``` dart
import 'dart:convert';
import 'dart:io';

import 'package:http/http.dart' as http;
import '../models/product.dart';

class ProductApi {
  ProductApi({http.Client? client})
      : _client = client ?? http.Client();

  final http.Client _client;
  static final Uri _base = Uri.parse('https://fakestoreapi.com');

  Future<List<Product>> fetchAll() async {
    final response = await _client
        .get(_base.resolve('/products'))
        .timeout(const Duration(seconds: 10));

    if (response.statusCode != 200) {
      throw HttpException('Erreur HTTP ${response.statusCode}');
    }

    final data = jsonDecode(response.body) as List<dynamic>;
    return data
        .map((item) => Product.fromJson(item as Map<String, dynamic>))
        .toList();
  }

  Future<Product> fetchById(int id) async {
    final response = await _client
        .get(_base.resolve('/products/$id'))
        .timeout(const Duration(seconds: 10));

    if (response.statusCode != 200) {
      throw HttpException('Produit introuvable : ${response.statusCode}');
    }

    return Product.fromJson(
      jsonDecode(response.body) as Map<String, dynamic>,
    );
  }

  Future<List<String>> fetchCategories() async {
    final response = await _client
        .get(_base.resolve('/products/categories'))
        .timeout(const Duration(seconds: 10));

    if (response.statusCode != 200) {
      throw HttpException('Erreur de chargement des catégories');
    }

    return (jsonDecode(response.body) as List<dynamic>)
        .map((value) => value.toString())
        .toList();
  }

  Future<Product> create(Product product) async {
    final response = await _client
        .post(
          _base.resolve('/products'),
          headers: {'Content-Type': 'application/json'},
          body: jsonEncode(product.toJson()),
        )
        .timeout(const Duration(seconds: 10));

    if (response.statusCode != 200 && response.statusCode != 201) {
      throw HttpException('Échec POST : ${response.statusCode}');
    }

    return Product.fromJson(
      jsonDecode(response.body) as Map<String, dynamic>,
    );
  }

  void close() => _client.close();
}
```

À retenir : client injectable, `timeout`, vérification du statut, puis
décodage JSON. L'injection du client permet de le remplacer par
`MockClient` lors des tests.

## 9. Étape 3 --- Cache SQLite

Créer `lib/services/product_cache.dart` :

``` dart
import 'package:path/path.dart';
import 'package:sqflite/sqflite.dart';

import '../models/product.dart';

class ProductCache {
  Database? _db;

  Future<Database> get database async {
    if (_db != null) return _db!;

    final directory = await getDatabasesPath();
    final path = join(directory, 'boutique.db');

    _db = await openDatabase(
      path,
      version: 1,
      onCreate: (db, version) async {
        await db.execute('''
          CREATE TABLE products (
            id INTEGER PRIMARY KEY,
            title TEXT NOT NULL,
            price REAL NOT NULL,
            description TEXT NOT NULL,
            category TEXT NOT NULL,
            image TEXT NOT NULL,
            rate REAL NOT NULL,
            count INTEGER NOT NULL
          )
        ''');
      },
    );

    return _db!;
  }

  Future<void> saveAll(List<Product> products) async {
    final db = await database;

    await db.transaction((txn) async {
      await txn.delete('products');
      final batch = txn.batch();

      for (final product in products) {
        if (product.id == null) continue;
        batch.insert(
          'products',
          product.toRow(),
          conflictAlgorithm: ConflictAlgorithm.replace,
        );
      }

      await batch.commit(noResult: true);
    });
  }

  Future<List<Product>> readAll() async {
    final db = await database;
    final rows = await db.query(
      'products',
      orderBy: 'title COLLATE NOCASE ASC',
    );
    return rows.map(Product.fromRow).toList();
  }

  Future<Product?> readById(int id) async {
    final db = await database;
    final rows = await db.query(
      'products',
      where: 'id = ?',
      whereArgs: [id],
      limit: 1,
    );

    return rows.isEmpty ? null : Product.fromRow(rows.first);
  }
}
```

Pour SQL, toujours utiliser `whereArgs` plutôt que concaténer les
valeurs dans la requête : cela évite les injections SQL.

## 10. Étape 4 --- Repository réseau puis cache

Créer `lib/repositories/product_repository.dart` :

``` dart
import '../models/product.dart';
import '../services/product_api.dart';
import '../services/product_cache.dart';

class ProductRepository {
  ProductRepository(this._api, this._cache);

  final ProductApi _api;
  final ProductCache _cache;

  Future<List<Product>> getProducts() async {
    try {
      final products = await _api.fetchAll();
      await _cache.saveAll(products);
      return products;
    } catch (_) {
      final cached = await _cache.readAll();
      if (cached.isNotEmpty) return cached;
      rethrow;
    }
  }

  Future<Product> getProduct(int id) async {
    try {
      return await _api.fetchById(id);
    } catch (_) {
      final cached = await _cache.readById(id);
      if (cached != null) return cached;
      rethrow;
    }
  }

  Future<Product> addProduct(Product product) => _api.create(product);

  Future<List<String>> getCategories() => _api.fetchCategories();
}
```

Stratégie :

1.  essayer le réseau ;
2.  en cas de succès, mettre à jour SQLite ;
3.  en cas d'échec, lire le cache ;
4.  si le cache est vide, relancer l'erreur avec `rethrow`.

## 11. Étape 5 --- Favoris avec SharedPreferences

Créer `lib/services/favorites_storage.dart` :

``` dart
import 'package:shared_preferences/shared_preferences.dart';

class FavoritesStorage {
  static const _key = 'favorite_product_ids';

  Future<Set<int>> load() async {
    final prefs = await SharedPreferences.getInstance();
    final values = prefs.getStringList(_key) ?? [];

    return values.map(int.tryParse).whereType<int>().toSet();
  }

  Future<void> save(Set<int> ids) async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.setStringList(
      _key,
      ids.map((id) => id.toString()).toList(),
    );
  }
}
```

SharedPreferences convient aux petites valeurs clé/valeur. Ne pas y
stocker un mot de passe ou un jeton sensible.

## 12. Étape 6 --- Provider et ChangeNotifier

### 12.1 ProductsProvider

Créer `lib/providers/products_provider.dart` :

``` dart
import 'package:flutter/foundation.dart';

import '../models/product.dart';
import '../repositories/product_repository.dart';

class ProductsProvider extends ChangeNotifier {
  ProductsProvider(this._repository);

  final ProductRepository _repository;

  List<Product> _products = [];
  bool _loading = false;
  String? _error;
  String _query = '';

  List<Product> get products => List.unmodifiable(_products);
  bool get loading => _loading;
  String? get error => _error;

  List<Product> get visibleProducts {
    final query = _query.trim().toLowerCase();

    return _products.where((product) {
      return query.isEmpty || product.title.toLowerCase().contains(query);
    }).toList();
  }

  Future<void> refresh() async {
    _loading = true;
    _error = null;
    notifyListeners();

    try {
      _products = await _repository.getProducts();
    } catch (_) {
      _error = 'Impossible de charger les produits.';
    } finally {
      _loading = false;
      notifyListeners();
    }
  }

  Future<Product> getById(int id) => _repository.getProduct(id);

  Future<void> add(Product product) async {
    await _repository.addProduct(product);
    await refresh();
  }

  void search(String value) {
    _query = value;
    notifyListeners();
  }
}
```

### 12.2 FavoritesProvider

Créer `lib/providers/favorites_provider.dart` :

``` dart
import 'package:flutter/foundation.dart';
import '../services/favorites_storage.dart';

class FavoritesProvider extends ChangeNotifier {
  FavoritesProvider(this._storage);

  final FavoritesStorage _storage;
  Set<int> _ids = {};

  Set<int> get ids => Set.unmodifiable(_ids);
  bool isFavorite(int id) => _ids.contains(id);

  Future<void> load() async {
    _ids = await _storage.load();
    notifyListeners();
  }

  Future<void> toggle(int id) async {
    if (_ids.contains(id)) {
      _ids.remove(id);
    } else {
      _ids.add(id);
    }

    await _storage.save(_ids);
    notifyListeners();
  }
}
```

### 12.3 watch, read et select

  Méthode                    Quand ?
  -------------------------- ----------------------------------------
  `context.watch<T>()`       Dans `build()`, pour écouter le modèle
  `context.read<T>()`        Dans un événement, sans abonnement
  `context.select<T, R>()`   Écouter uniquement une propriété

``` dart
final favorite = context.select<FavoritesProvider, bool>(
  (model) => model.isFavorite(product.id!),
);

IconButton(
  onPressed: () => context.read<FavoritesProvider>().toggle(product.id!),
  icon: Icon(favorite ? Icons.favorite : Icons.favorite_border),
);
```

Ne pas utiliser `watch` dans `onPressed`.

## 13. Étape 7 --- Initialiser l'application

Créer `lib/main.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import 'app.dart';
import 'providers/favorites_provider.dart';
import 'providers/products_provider.dart';
import 'repositories/product_repository.dart';
import 'services/favorites_storage.dart';
import 'services/product_api.dart';
import 'services/product_cache.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final repository = ProductRepository(ProductApi(), ProductCache());

  runApp(
    MultiProvider(
      providers: [
        ChangeNotifierProvider(
          create: (_) => ProductsProvider(repository)..refresh(),
        ),
        ChangeNotifierProvider(
          create: (_) => FavoritesProvider(FavoritesStorage())..load(),
        ),
      ],
      child: const BoutiqueApp(),
    ),
  );
}
```

Créer `lib/app.dart` :

``` dart
import 'package:flutter/material.dart';
import 'router/app_router.dart';

class BoutiqueApp extends StatelessWidget {
  const BoutiqueApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp.router(
      debugShowCheckedModeBanner: false,
      title: 'Ma Boutique',
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF1565C0),
        ),
        useMaterial3: true,
      ),
      routerConfig: appRouter,
    );
  }
}
```

`MultiProvider` met les modèles à disposition de tous les écrans
descendants.

## 14. Étape 8 --- Navigation avec go_router

Créer `lib/router/app_router.dart` :

``` dart
import 'package:go_router/go_router.dart';

import '../screens/add_product_screen.dart';
import '../screens/favorites_screen.dart';
import '../screens/product_detail_screen.dart';
import '../screens/product_list_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/',
  routes: [
    GoRoute(
      path: '/',
      builder: (context, state) => const ProductListScreen(),
      routes: [
        GoRoute(
          path: 'produit/:id',
          builder: (context, state) => ProductDetailScreen(
            id: int.parse(state.pathParameters['id']!),
          ),
        ),
        GoRoute(
          path: 'ajout',
          builder: (context, state) => const AddProductScreen(),
        ),
      ],
    ),
    GoRoute(
      path: '/favoris',
      builder: (context, state) => const FavoritesScreen(),
    ),
  ],
);
```

-   `context.push('/produit/1')` empile une page et permet le retour.
-   `context.go('/favoris')` navigue vers la destination configurée.

## 15. Étape 9 --- Widgets réutilisables

### 15.1 ProductCard

Créer `lib/widgets/product_card.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../models/product.dart';
import '../providers/favorites_provider.dart';

class ProductCard extends StatelessWidget {
  const ProductCard({super.key, required this.product});

  final Product product;

  @override
  Widget build(BuildContext context) {
    final id = product.id!;

    final favorite = context.select<FavoritesProvider, bool>(
      (model) => model.isFavorite(id),
    );

    return Card(
      child: ListTile(
        leading: SizedBox(
          width: 56,
          child: Image.network(
            product.image,
            fit: BoxFit.contain,
            errorBuilder: (_, __, ___) =>
                const Icon(Icons.image_not_supported),
          ),
        ),
        title: Text(
          product.title,
          maxLines: 2,
          overflow: TextOverflow.ellipsis,
        ),
        subtitle: Text('${product.price.toStringAsFixed(2)} \$'),
        onTap: () => context.push('/produit/$id'),
        trailing: IconButton(
          onPressed: () => context.read<FavoritesProvider>().toggle(id),
          icon: Icon(
            favorite ? Icons.favorite : Icons.favorite_border,
            color: favorite ? Colors.red : null,
          ),
        ),
      ),
    );
  }
}
```

### 15.2 LoadingView

Créer `lib/widgets/loading_view.dart` :

``` dart
import 'package:flutter/material.dart';

class LoadingView extends StatelessWidget {
  const LoadingView({super.key});

  @override
  Widget build(BuildContext context) {
    return const Center(child: CircularProgressIndicator());
  }
}
```

### 15.3 ErrorView

Créer `lib/widgets/error_view.dart` :

``` dart
import 'package:flutter/material.dart';

class ErrorView extends StatelessWidget {
  const ErrorView({
    super.key,
    required this.message,
    required this.onRetry,
  });

  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const Icon(Icons.cloud_off, size: 48),
          Text(message, textAlign: TextAlign.center),
          const SizedBox(height: 12),
          FilledButton(
            onPressed: onRetry,
            child: const Text('Réessayer'),
          ),
        ],
      ),
    );
  }
}
```

## 16. Étape 10 --- Écran Catalogue

Créer `lib/screens/product_list_screen.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';
import 'package:provider/provider.dart';

import '../providers/products_provider.dart';
import '../widgets/error_view.dart';
import '../widgets/loading_view.dart';
import '../widgets/product_card.dart';

class ProductListScreen extends StatelessWidget {
  const ProductListScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final model = context.watch<ProductsProvider>();

    return Scaffold(
      appBar: AppBar(
        title: const Text('Ma Boutique'),
        actions: [
          IconButton(
            onPressed: () => context.go('/favoris'),
            icon: const Icon(Icons.favorite),
          ),
          IconButton(
            onPressed: () => context.push('/ajout'),
            icon: const Icon(Icons.add),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.all(12),
            child: TextField(
              onChanged: context.read<ProductsProvider>().search,
              decoration: const InputDecoration(
                prefixIcon: Icon(Icons.search),
                hintText: 'Rechercher un produit',
                border: OutlineInputBorder(),
              ),
            ),
          ),
          Expanded(
            child: Builder(
              builder: (context) {
                if (model.loading && model.products.isEmpty) {
                  return const LoadingView();
                }

                if (model.error != null && model.products.isEmpty) {
                  return ErrorView(
                    message: model.error!,
                    onRetry: () =>
                        context.read<ProductsProvider>().refresh(),
                  );
                }

                if (model.visibleProducts.isEmpty) {
                  return const Center(child: Text('Aucun produit trouvé.'));
                }

                return RefreshIndicator(
                  onRefresh: () =>
                      context.read<ProductsProvider>().refresh(),
                  child: ListView.builder(
                    itemCount: model.visibleProducts.length,
                    itemBuilder: (context, index) {
                      final product = model.visibleProducts[index];
                      return ProductCard(
                        key: ValueKey(product.id),
                        product: product,
                      );
                    },
                  ),
                );
              },
            ),
          ),
        ],
      ),
    );
  }
}
```

Les trois états obligatoires sont : chargement, erreur et données. Le
Future ou le chargement ne doit pas être recréé à chaque reconstruction.

## 17. Étape 11 --- Écran Détail

Créer `lib/screens/product_detail_screen.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/product.dart';
import '../providers/favorites_provider.dart';
import '../providers/products_provider.dart';

class ProductDetailScreen extends StatefulWidget {
  const ProductDetailScreen({super.key, required this.id});

  final int id;

  @override
  State<ProductDetailScreen> createState() => _ProductDetailScreenState();
}

class _ProductDetailScreenState extends State<ProductDetailScreen> {
  late Future<Product> _future;

  @override
  void initState() {
    super.initState();
    _future = context.read<ProductsProvider>().getById(widget.id);
  }

  @override
  Widget build(BuildContext context) {
    final favorite = context.watch<FavoritesProvider>()
        .isFavorite(widget.id);

    return Scaffold(
      appBar: AppBar(title: const Text('Détail du produit')),
      body: FutureBuilder<Product>(
        future: _future,
        builder: (context, snapshot) {
          if (snapshot.connectionState == ConnectionState.waiting) {
            return const Center(child: CircularProgressIndicator());
          }

          if (snapshot.hasError || !snapshot.hasData) {
            return const Center(
              child: Text('Impossible de charger ce produit.'),
            );
          }

          final product = snapshot.data!;

          return ListView(
            padding: const EdgeInsets.all(20),
            children: [
              SizedBox(
                height: 230,
                child: Image.network(
                  product.image,
                  fit: BoxFit.contain,
                  errorBuilder: (_, __, ___) =>
                      const Icon(Icons.image_not_supported),
                ),
              ),
              Text(
                product.title,
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              Text('${product.price.toStringAsFixed(2)} \$'),
              Text('Catégorie : ${product.category}'),
              Text('Note : ${product.rate} / 5'),
              const SizedBox(height: 12),
              Text(product.description),
              const SizedBox(height: 20),
              FilledButton.icon(
                onPressed: () => context
                    .read<FavoritesProvider>()
                    .toggle(widget.id),
                icon: Icon(
                  favorite ? Icons.favorite : Icons.favorite_border,
                ),
                label: Text(
                  favorite ? 'Retirer des favoris' : 'Ajouter aux favoris',
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}
```

Le `Future` est créé dans `initState()`, et non dans `build()`, pour
éviter de relancer la requête à chaque reconstruction.

## 18. Étape 12 --- Formulaire et POST

Créer `lib/screens/add_product_screen.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../models/product.dart';
import '../providers/products_provider.dart';

class AddProductScreen extends StatefulWidget {
  const AddProductScreen({super.key});

  @override
  State<AddProductScreen> createState() => _AddProductScreenState();
}

class _AddProductScreenState extends State<AddProductScreen> {
  final _formKey = GlobalKey<FormState>();
  final _title = TextEditingController();
  final _price = TextEditingController();
  final _description = TextEditingController();

  bool _sending = false;

  @override
  void dispose() {
    _title.dispose();
    _price.dispose();
    _description.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;

    setState(() => _sending = true);

    try {
      final product = Product(
        id: null,
        title: _title.text.trim(),
        price: double.parse(_price.text.trim()),
        description: _description.text.trim(),
        category: 'electronics',
        image: 'https://i.pravatar.cc',
        rate: 0,
        count: 0,
      );

      await context.read<ProductsProvider>().add(product);

      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Réponse de création reçue de l’API.'),
        ),
      );
      Navigator.of(context).pop();
    } catch (error) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text('Échec de l’ajout : $error')),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Ajouter un produit')),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            TextFormField(
              controller: _title,
              decoration: const InputDecoration(labelText: 'Nom du produit'),
              validator: (value) =>
                  value == null || value.trim().isEmpty
                      ? 'Le nom est obligatoire'
                      : null,
            ),
            TextFormField(
              controller: _price,
              keyboardType: const TextInputType.numberWithOptions(
                decimal: true,
              ),
              decoration: const InputDecoration(labelText: 'Prix'),
              validator: (value) {
                final amount = double.tryParse(value ?? '');
                return amount == null || amount <= 0
                    ? 'Saisir un prix valide'
                    : null;
              },
            ),
            TextFormField(
              controller: _description,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Description'),
              validator: (value) =>
                  value == null || value.trim().length < 5
                      ? 'Description trop courte'
                      : null,
            ),
            const SizedBox(height: 20),
            FilledButton(
              onPressed: _sending ? null : _submit,
              child: _sending
                  ? const CircularProgressIndicator()
                  : const Text('Envoyer'),
            ),
          ],
        ),
      ),
    );
  }
}
```

Le formulaire vérifie les entrées, libère les contrôleurs dans
`dispose()` et teste `mounted` après les `await`.

## 19. Étape 13 --- Écran Favoris

Créer `lib/screens/favorites_screen.dart` :

``` dart
import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../providers/favorites_provider.dart';
import '../providers/products_provider.dart';
import '../widgets/product_card.dart';

class FavoritesScreen extends StatelessWidget {
  const FavoritesScreen({super.key});

  @override
  Widget build(BuildContext context) {
    final ids = context.watch<FavoritesProvider>().ids;
    final products = context.watch<ProductsProvider>().products;

    final favorites = products.where(
      (product) => product.id != null && ids.contains(product.id),
    ).toList();

    return Scaffold(
      appBar: AppBar(title: const Text('Mes favoris')),
      body: favorites.isEmpty
          ? const Center(child: Text('Aucun favori pour le moment.'))
          : ListView.builder(
              itemCount: favorites.length,
              itemBuilder: (context, index) {
                final product = favorites[index];
                return ProductCard(
                  key: ValueKey(product.id),
                  product: product,
                );
              },
            ),
    );
  }
}
```

## 20. Étape 14 --- Tests automatisés

### 20.1 Test du modèle

Créer `test/product_model_test.dart` :

``` dart
import 'package:flutter_test/flutter_test.dart';
import 'package:boutique_api/models/product.dart';

void main() {
  test('fromJson convertit un produit et son rating', () {
    final product = Product.fromJson({
      'id': 1,
      'title': 'Sac',
      'price': 35,
      'description': 'Sac de cours',
      'category': 'bags',
      'image': '',
      'rating': {'rate': 4.5, 'count': 20},
    });

    expect(product.id, 1);
    expect(product.title, 'Sac');
    expect(product.price, 35.0);
    expect(product.rate, 4.5);
    expect(product.count, 20);
  });

  test('rating absent utilise les valeurs par défaut', () {
    final product = Product.fromJson({
      'id': 2,
      'title': 'Cahier',
      'price': 10,
    });

    expect(product.rate, 0);
    expect(product.count, 0);
  });
}
```

### 20.2 Test du service HTTP avec MockClient

Créer `test/product_api_test.dart` :

``` dart
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';

import 'package:boutique_api/services/product_api.dart';

void main() {
  test('fetchAll convertit le JSON', () async {
    final client = MockClient((request) async {
      return http.Response(
        '''
        [
          {
            "id": 1,
            "title": "Sac",
            "price": 35,
            "description": "Sac de cours",
            "category": "bags",
            "image": "",
            "rating": {"rate": 4.5, "count": 20}
          }
        ]
        ''',
        200,
      );
    });

    final products = await ProductApi(client: client).fetchAll();

    expect(products.length, 1);
    expect(products.single.title, 'Sac');
    expect(products.single.price, 35.0);
  });

  test('un statut 500 provoque HttpException', () {
    final client = MockClient(
      (_) async => http.Response('', 500),
    );

    final api = ProductApi(client: client);

    expect(api.fetchAll(), throwsA(isA<HttpException>()));
  });
}
```

Lancer les tests :

``` bash
flutter test
```

## 21. Vérification finale

``` bash
dart format .
flutter analyze
flutter test
flutter devices
flutter run
```

### Scénarios de recette

-   [ ] Le catalogue affiche les produits de l'API.
-   [ ] Le chargement est visible pendant la requête.
-   [ ] Une erreur réseau affiche un message et un bouton Réessayer.
-   [ ] L'actualisation recharge le catalogue.
-   [ ] La recherche filtre les produits.
-   [ ] Une carte ouvre le bon détail.
-   [ ] Un produit peut être ajouté/retiré des favoris.
-   [ ] Les favoris restent après redémarrage.
-   [ ] Le formulaire refuse les valeurs invalides.
-   [ ] Le formulaire envoie une requête POST.
-   [ ] Les produits déjà mis en cache sont accessibles hors ligne.
-   [ ] Les tests passent.

## 22. Erreurs fréquentes

  -------------------------------------------------------------------------------------
  Symptôme                              Cause                   Correction
  ------------------------------------- ----------------------- -----------------------
  `SocketException`                     Réseau ou URL           Vérifier connexion et
                                        inaccessible            URL

  APK release sans données              Permission Internet     Manifeste principal
                                        absente                 

  `MissingPluginException`              Plugin natif ajouté     Arrêter puis relancer
                                        sans relance            

  `FormatException`                     JSON inattendu          Vérifier le statut HTTP
                                                                avant décodage

  `RenderFlex overflowed`               Texte trop long dans    `Expanded`, `ellipsis`
                                        une Row                 

  `unbounded height`                    ListView dans Column    `Expanded`
                                        sans hauteur bornée     

  Requêtes répétées                     Future créé dans        Conserver le Future ou
                                        `build()`               utiliser Provider

  `setState() called after dispose()`   Écran fermé pendant un  Vérifier `mounted`
                                        await                   
  -------------------------------------------------------------------------------------

## 23. Compléments du TD à connaître

### 23.1 État éphémère et applicatif

-   Éphémère : texte saisi, onglet, animation → `setState`.
-   Applicatif : produits, favoris, panier → Provider ou autre solution
    dédiée.

### 23.2 Provider, Riverpod et GetX

  -----------------------------------------------------------------------
  Solution                Principe                Place dans ce TP
  ----------------------- ----------------------- -----------------------
  setState                État local              État éphémère

  Provider                ChangeNotifier +        Solution de référence
                          notifyListeners         

  Riverpod                Providers testables     Alternative à comparer
                          sans BuildContext       

  GetX                    `.obs`, `Obx`           Complément
  -----------------------------------------------------------------------

Aperçu Riverpod (non requis pour l'implémentation principale) :

``` dart
class ProductsNotifier extends AsyncNotifier<List<Product>> {
  @override
  Future<List<Product>> build() {
    return ref.watch(productRepositoryProvider).getProducts();
  }
}
```

Une application Riverpod utilise `ProviderScope`. Ne pas mélanger les
deux solutions sans objectif pédagogique.

### 23.3 Choisir le stockage

  Besoin                                          Outil
  ----------------------------------------------- --------------------------
  Identifiants des favoris                        `shared_preferences`
  Produits structurés et requêtables hors ligne   `sqflite`
  Jeton d'authentification                        `flutter_secure_storage`

SharedPreferences et SQLite ne sont pas des stockages chiffrés : ne pas
y enregistrer de secrets.

### 23.4 Navigation

-   `push` empile une route ; retour possible.
-   `go` navigue vers une destination selon la configuration du routeur.
-   `state.pathParameters` récupère un paramètre de chemin.

## 24. Travail demandé

### Partie A --- Compréhension

1.  Expliquer les rôles de l'écran, du Provider, du Repository et du
    Service.
2.  Distinguer GET et POST.
3.  Expliquer la conversion JSON vers un modèle Dart.
4.  Justifier l'utilisation de `timeout`.
5.  Expliquer `watch`, `read` et `select`.
6.  Justifier le choix de SharedPreferences et SQLite.

### Partie B --- Réalisation

Réaliser les quatre écrans du projet en respectant l'architecture
présentée.

### Partie C --- Améliorations

1.  Ajouter le filtre par catégorie avec `/products/categories`.
2.  Ajouter un tri par prix croissant/décroissant.
3.  Afficher un indicateur lorsque les données proviennent du cache.
4.  Ajouter une confirmation avant suppression.
5.  Ajouter un panier.
6.  Tester le Provider.
7.  Tester le Repository avec un service simulé.

## 25. Barème indicatif sur 20

  Critère                                        Points
  -------------------------------------------- --------
  Projet, dépendances et permission Internet          2
  Modèle et conversion JSON                           2
  Service HTTP GET/POST, statut, timeout              3
  Architecture en couches                             2
  Provider et trois états                             3
  Navigation go_router                                2
  Favoris persistants                                 2
  Cache SQLite / mode hors ligne                      2
  Tests et qualité du code                            2
  **Total**                                      **20**

## 26. Mémo des commandes

``` bash
flutter create --org ci.uia.miage boutique_api
cd boutique_api
flutter pub add http provider go_router shared_preferences sqflite path
flutter pub get
dart format .
flutter analyze
flutter test
flutter run
flutter build apk --release
```

## 27. Fiche mémo finale

-   UI = f(état) : Flutter reconstruit l'interface à partir de l'état.
-   `build()` reste pure : aucune requête réseau.
-   `Future`, `async`, `await` pour les opérations asynchrones.
-   Vérifier le statut HTTP avant `jsonDecode`.
-   Toujours fixer un `timeout`.
-   Convertir tôt le JSON en objets Dart.
-   Séparer Écran, Provider, Repository et Service.
-   Provider est la solution de référence de ce TP.
-   `watch` dans `build`, `read` dans les événements, `select` pour une
    partie de l'état.
-   Afficher chargement, erreur et données.
-   SharedPreferences pour les petites préférences, SQLite pour les
    données structurées.
-   `MockClient` permet de tester le service sans Internet.
-   Permission Internet dans le manifeste Android principal.

------------------------------------------------------------------------

**Fin du tutoriel --- TP Flutter : Fake Store API**\
Ce support est une base d'apprentissage : exécuter chaque étape, lire
les extraits, puis être capable d'expliquer les choix d'architecture.
Vérifier les versions installées et la documentation des paquets sur
`pub.dev`.
