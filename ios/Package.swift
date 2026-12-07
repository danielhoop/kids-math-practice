// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "TimesTables",
    platforms: [.iOS(.v17)],
    products: [
        .library(name: "TimesTables", targets: ["TimesTables"])
    ],
    targets: [
        .target(name: "TimesTables", path: "Domain"),
        .testTarget(name: "TimesTablesTests", dependencies: ["TimesTables"], path: "Tests")
    ]
)
